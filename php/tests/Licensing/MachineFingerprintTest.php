<?php

namespace ZionEX\Platform\Tests\Licensing;

use Orchestra\Testbench\TestCase;
use ZionEX\Platform\Licensing\MachineFingerprint;

final class MachineFingerprintTest extends TestCase
{
    public function test_it_is_stable_and_short(): void
    {
        MachineFingerprint::forget();
        $fp = MachineFingerprint::get();
        $this->assertTrue($fp === 'unknown' || preg_match('/^[0-9a-f]{32}$/', $fp) === 1, $fp);
        MachineFingerprint::forget();
        $this->assertSame($fp, MachineFingerprint::get());
    }
}
