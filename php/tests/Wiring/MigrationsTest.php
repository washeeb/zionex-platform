<?php

namespace ZionEX\Platform\Tests\Wiring;

use Orchestra\Testbench\TestCase;
use ZionEX\Platform\PlatformServiceProvider;

/** An app with its own audit tables switches the platform's off; every other app gets them. */
final class MigrationsTest extends TestCase
{
    private bool $off = false;

    protected function getPackageProviders($app): array
    {
        return [PlatformServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('zionex.migrations', ! $this->off);
    }

    private function platformPaths(): array
    {
        return array_filter($this->app['migrator']->paths(), fn ($p) => str_contains(str_replace('\\', '/', $p), 'php/src/../database/migrations'));
    }

    public function test_the_platform_tables_come_by_default(): void
    {
        $this->assertCount(1, $this->platformPaths());
    }

    public function test_an_app_with_its_own_tables_can_switch_them_off(): void
    {
        $this->off = true;
        $this->refreshApplication();
        $this->assertCount(0, $this->platformPaths());
    }
}
