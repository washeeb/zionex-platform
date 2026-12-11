<?php

namespace ZionEX\Platform\Support;

use Illuminate\Support\Str;

/**
 * Plain wording for messages people act on, the same in every ZionEX product: counts with the right plural ("1 line",
 * "3 lines", never "line(s)"), the verb to match ("1 row has", "3 rows have"), lists that name things ("A, B and C";
 * "A, B and 4 more"), quantities as people write them ("-2 BOX", never "-2.000") and text cut to fit at a word.
 * The browser has the same rules: @washeeb/zionex-office-ui/words.
 */
final class Words
{
    /** "1 line", "3 lines", "2 batches", "1.5 hours"; give the plural when English does not add -s or -es. Takes what the database hands back too ("3", "2.50"). */
    public static function count(int|float|string $n, string $one, ?string $many = null): string
    {
        $v = (float) $n;

        return self::number($v).' '.(abs($v) == 1 ? $one : ($many ?? Str::plural($one)));
    }

    /** The verb that goes with a count: verb(1, 'has', 'have') is "has", verb(3, 'has', 'have') is "have". */
    public static function verb(int|float|string $n, string $one, string $many): string
    {
        return abs((float) $n) == 1 ? $one : $many;
    }

    /**
     * "A", "A and B", "A, B and C"; past $max: "A, B, C and 4 more".
     *
     * @param  iterable<string>  $items
     */
    public static function list(iterable $items, int $max = 3): string
    {
        $items = array_values(array_filter(array_map('strval', is_array($items) ? $items : iterator_to_array($items)), fn ($s) => $s !== ''));
        $n = count($items);
        if ($n === 0) {
            return '';
        }
        if ($n > $max) {
            return implode(', ', array_slice($items, 0, $max)).' and '.($n - $max).' more';
        }

        return $n === 1 ? $items[0] : implode(', ', array_slice($items, 0, -1)).' and '.$items[$n - 1];
    }

    /**
     * A quantity as people write it, with its unit: "-2.000" → "-2 BOX", 1500.5 → "1,500.5 KG". $scale divides a
     * stored whole number first (1000 for quantities kept in thousandths).
     */
    public static function qty(int|float|string $qty, ?string $unit = null, int $scale = 1): string
    {
        $text = self::number(is_string($qty) && $scale === 1 ? $qty : ((float) $qty) / max(1, $scale));

        return $unit ? "{$text} {$unit}" : $text;
    }

    /** A number with thousands separators and no trailing zeros: "1,240", "-2", "1.5" (up to 3 decimals, as stored). */
    public static function number(int|float|string $n): string
    {
        $s = is_string($n) && is_numeric($n) ? $n : sprintf('%.3F', (float) $n);
        $neg = str_starts_with(ltrim($s), '-');
        [$whole, $frac] = array_pad(explode('.', ltrim(ltrim($s), '+-')), 2, '');
        $frac = rtrim(substr($frac, 0, 3), '0');
        $text = number_format((int) $whole).($frac !== '' ? ".{$frac}" : '');

        return ($neg && $text !== '0' ? '-' : '').$text;
    }

    /** Cut to fit a column, ending with "…" rather than mid-word where it can. */
    public static function fit(string $text, int $max = 255): string
    {
        if (mb_strlen($text) <= $max) {
            return $text;
        }
        $cut = mb_substr($text, 0, $max - 1);
        $space = mb_strrpos($cut, ' ');

        return ($space !== false && $space > $max * 0.7 ? mb_substr($cut, 0, $space) : $cut).'…';
    }
}
