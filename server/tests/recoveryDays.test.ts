import { expect, it } from 'vitest';
import { recoveryDays } from '../src/utils/recoveryDays.js';

it('reads recovery times in days, weeks, months and years', () => {
    expect(recoveryDays('10 Days')).toBe(10);
    expect(recoveryDays('46')).toBe(46);
    expect(recoveryDays('3 weeks')).toBe(21);
    expect(recoveryDays('1 wk')).toBe(7);
    expect(recoveryDays('2 months')).toBe(60);
    expect(recoveryDays('1.5 years')).toBe(548);
    expect(recoveryDays('about 6mo')).toBe(180);
});

it('returns null when there is no usable number', () => {
    for (const text of ['ongoing', '', undefined, null, 'still recovering', '4 sessions']) {
        expect(recoveryDays(text)).toBeNull();
    }
});
