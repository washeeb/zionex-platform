<?php

namespace ZionEX\Platform\Backup;

use RuntimeException;

/** A backup that cannot be made, read or put back, in words for the person who asked. */
final class BackupException extends RuntimeException {}
