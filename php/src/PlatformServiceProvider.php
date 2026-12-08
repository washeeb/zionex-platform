<?php

namespace ZionEX\Platform;

use Illuminate\Support\ServiceProvider;
use ZionEX\Platform\Audit\AuditLog;
use ZionEX\Platform\Audit\Outbox;

/**
 * Laravel wiring: the platform's config (config/zionex.php in the app overrides it) and its migrations (audit trail
 * and outbox). Licensing needs neither and works without Laravel.
 */
final class PlatformServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/zionex.php', 'zionex');
        $this->app->singleton(AuditLog::class);
        $this->app->singleton(Outbox::class);
    }

    public function boot(): void
    {
        $this->loadMigrationsFrom(__DIR__.'/../database/migrations');
        $this->publishes([__DIR__.'/../config/zionex.php' => config_path('zionex.php')], 'zionex-config');
    }
}
