<?php

namespace ZionEX\Platform\Tests\Identity;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Orchestra\Testbench\TestCase;
use SensitiveParameter;
use Spatie\LaravelPasskeys\LaravelPasskeysServiceProvider;
use ZionEX\Platform\Identity\AuthenticatorApp;
use ZionEX\Platform\Identity\CodeSender;
use ZionEX\Platform\Identity\Passkeys\AuthenticationOptions;
use ZionEX\Platform\Identity\SignInCode;
use ZionEX\Platform\Identity\TwoStep;
use ZionEX\Platform\Identity\TwoStepUser;
use ZionEX\Platform\PlatformServiceProvider;

final class Person extends Model implements TwoStepUser
{
    use HasUuids;

    protected $table = 'people';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['secret' => 'encrypted', 'recovery' => 'encrypted:array', 'by_code' => 'boolean'];
    }

    public function getAuthIdentifier()
    {
        return $this->getKey();
    }

    public function getAppAuthenticationSecret(): ?string
    {
        return $this->secret;
    }

    public function saveAppAuthenticationSecret(#[SensitiveParameter] ?string $secret): void
    {
        $this->forceFill(['secret' => $secret])->save();
    }

    public function getAppAuthenticationHolderName(): string
    {
        return $this->email;
    }

    public function getAppAuthenticationRecoveryCodes(): ?array
    {
        return $this->recovery;
    }

    public function saveAppAuthenticationRecoveryCodes(#[SensitiveParameter] ?array $codes): void
    {
        $this->forceFill(['recovery' => $codes])->save();
    }

    public function usesSignInCode(): bool
    {
        return (bool) $this->by_code;
    }
}

final class FakeSender implements CodeSender
{
    /** @var list<string> */
    public array $sent = [];

    public function send(TwoStepUser $user, #[SensitiveParameter] string $code, int $minutes): ?string
    {
        $this->sent[] = $code;

        return 'e-mail '.SignInCode::maskEmail($user->getAppAuthenticationHolderName());
    }
}

final class IdentityTest extends TestCase
{
    use RefreshDatabase;

    protected function getPackageProviders($app): array
    {
        return [PlatformServiceProvider::class, LaravelPasskeysServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('database.default', 'testing');
        $app['config']->set('app.key', 'base64:'.base64_encode(str_repeat('k', 32)));
        $app['config']->set('cache.default', 'array');
    }

    protected function afterRefreshingDatabase(): void
    {
        Schema::dropIfExists('people');
        Schema::create('people', function ($t) {
            $t->uuid('id')->primary();
            $t->string('email');
            $t->text('secret')->nullable();
            $t->text('recovery')->nullable();
            $t->boolean('by_code')->default(false);
            $t->timestamps();
        });
    }

    private function person(array $more = []): Person
    {
        return Person::create($more + ['email' => 'ama@example.org']);
    }

    public function test_an_authenticator_code_works_once_and_a_wrong_one_never(): void
    {
        $app = app(AuthenticatorApp::class);
        $p = $this->person();
        $this->assertFalse($app->isEnabled($p));
        $secret = $app->generateSecret();
        $p->saveAppAuthenticationSecret($secret);
        $this->assertSame(16, strlen($secret));
        $this->assertTrue($app->isEnabled($p->fresh()));
        $this->assertStringStartsWith('data:image/', $app->qrCodeDataUri($p, $secret, 'Grace Chapel'));

        $code = $app->currentCode($secret);
        $this->assertTrue($app->verifyCode($code, $secret, once: true));
        $this->assertFalse($app->verifyCode($code, $secret, once: true), 'a code that was seen cannot be used again');
        $this->assertFalse($app->verifyCode($code === '000000' ? '111111' : '000000', $secret));
        $this->assertNotSame($secret, Person::query()->toBase()->value('secret'), 'the secret is kept encrypted');
    }

    public function test_each_recovery_code_works_once(): void
    {
        $app = app(AuthenticatorApp::class);
        $p = $this->person();
        $codes = $app->generateRecoveryCodes();
        $this->assertCount(8, $codes);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{10}-[A-Za-z0-9]{10}$/', $codes[0]);
        $app->saveRecoveryCodes($p, $codes);
        $this->assertNotContains($codes[0], $p->fresh()->getAppAuthenticationRecoveryCodes(), 'kept hashed');

        $this->assertTrue($app->verifyRecoveryCode($p, $codes[3]));
        $this->assertFalse($app->verifyRecoveryCode($p, $codes[3]));
        $this->assertCount(7, $p->fresh()->getAppAuthenticationRecoveryCodes());
        $this->assertFalse($app->verifyRecoveryCode($p, 'not-a-code'));
    }

    public function test_a_code_by_message_works_once_for_ten_minutes_and_at_most_three_are_sent(): void
    {
        $sender = new FakeSender;
        $this->app->instance(CodeSender::class, $sender);
        $p = $this->person(['by_code' => true]);

        $this->assertSame([SignInCode::ID], array_keys(TwoStep::enabled($p)));
        $this->assertSame(SignInCode::ID, TwoStep::start($p));
        $this->assertSame('e-mail a…@example.org', app(SignInCode::class)->send($p));
        $this->assertNotNull(app(SignInCode::class)->send($p));
        $this->assertNull(app(SignInCode::class)->send($p), 'a fourth code within 10 minutes is refused');

        $last = end($sender->sent);
        $this->assertFalse(app(SignInCode::class)->verify($p, $sender->sent[0]), 'only the newest code works');
        $this->travel(11)->minutes();
        $this->assertFalse(app(SignInCode::class)->verify($p, $last), 'expired');
        $this->travelBack();
    }

    public function test_the_authenticator_comes_first_and_five_wrong_codes_mean_a_wait(): void
    {
        $this->app->instance(CodeSender::class, new FakeSender);
        $p = $this->person(['by_code' => true]);
        $p->saveAppAuthenticationSecret(app(AuthenticatorApp::class)->generateSecret());
        $this->assertSame([AuthenticatorApp::ID, SignInCode::ID], array_keys(TwoStep::enabled($p)));

        for ($i = 0; $i < 5; $i++) {
            $this->assertNull(TwoStep::tooManyTries($p));
            TwoStep::tried($p);
        }
        $this->assertGreaterThan(0, TwoStep::tooManyTries($p));
        TwoStep::cleared($p);
        $this->assertNull(TwoStep::tooManyTries($p));
    }

    public function test_without_a_sender_a_code_by_message_is_not_offered(): void
    {
        $this->assertSame([], TwoStep::enabled($this->person(['by_code' => true])));
    }

    public function test_passkey_sign_in_requires_the_device_to_check_the_person(): void
    {
        config(['passkeys.relying_party.id' => 'localhost']);
        $options = json_decode(app(AuthenticationOptions::class)->execute(), true);
        $this->assertSame('required', $options['userVerification']);
        $this->assertSame(43, strlen($options['challenge']), '32 random bytes, base64url');
    }
}
