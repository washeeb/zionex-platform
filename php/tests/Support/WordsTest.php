<?php

namespace ZionEX\Platform\Tests\Support;

use PHPUnit\Framework\TestCase;
use ZionEX\Platform\Support\Words;

final class WordsTest extends TestCase
{
    public function test_counts_say_one_line_and_three_lines(): void
    {
        $this->assertSame('1 line', Words::count(1, 'line'));
        $this->assertSame('3 lines', Words::count(3, 'line'));
        $this->assertSame('0 sales', Words::count(0, 'sale'));
        $this->assertSame('-1 unit', Words::count(-1, 'unit'));
        $this->assertSame('1,240 rows', Words::count(1240, 'row'));
        $this->assertSame('2 batches', Words::count(2, 'batch'));
        $this->assertSame('4 people', Words::count(4, 'person', 'people'));
        $this->assertSame('3 sales', Words::count('3', 'sale'));
        $this->assertSame('1 day', Words::count('1.000', 'day'));
        $this->assertSame('1.5 days', Words::count(1.5, 'day'));
    }

    public function test_verbs_agree_and_lists_name_things(): void
    {
        $this->assertSame('has', Words::verb(1, 'has', 'have'));
        $this->assertSame('have', Words::verb('2', 'has', 'have'));
        $this->assertSame('A', Words::list(['A']));
        $this->assertSame('A and B', Words::list(['A', 'B']));
        $this->assertSame('A, B and C', Words::list(['A', 'B', 'C']));
        $this->assertSame('A, B, C and 2 more', Words::list(['A', 'B', 'C', 'D', 'E']));
        $this->assertSame('', Words::list([]));
    }

    public function test_quantities_have_no_trailing_zeros(): void
    {
        $this->assertSame('-2 BOX', Words::qty('-2.000', 'BOX'));
        $this->assertSame('1,500.5', Words::qty('1500.500'));
        $this->assertSame('-2', Words::qty(-2000, null, 1000));
        $this->assertSame('0 PC', Words::qty('0.000', 'PC'));
        $this->assertSame('0', Words::qty('-0.000'));
        $this->assertSame('12.25', Words::number(12.25));
    }

    public function test_long_text_is_cut_at_a_word(): void
    {
        $cut = Words::fit(str_repeat('word ', 80), 40);
        $this->assertStringEndsWith('…', $cut);
        $this->assertLessThanOrEqual(40, mb_strlen($cut));
        $this->assertSame('short', Words::fit('short', 40));
    }
}
