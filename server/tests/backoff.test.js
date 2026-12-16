import { backoffDelayMs } from '../src/services/backoff.js';

const config = { baseMs: 1000, factor: 2, maxMs: 30000 };

describe('backoffDelayMs', () => {
  it('doubles each attempt when jitter is at its maximum', () => {
    const noJitter = () => 1;

    expect(backoffDelayMs(1, config, noJitter)).toBe(1000);
    expect(backoffDelayMs(2, config, noJitter)).toBe(2000);
    expect(backoffDelayMs(3, config, noJitter)).toBe(4000);
    expect(backoffDelayMs(4, config, noJitter)).toBe(8000);
    expect(backoffDelayMs(5, config, noJitter)).toBe(16000);
  });

  it('halves the delay when jitter is at its minimum', () => {
    const minJitter = () => 0;

    expect(backoffDelayMs(1, config, minJitter)).toBe(500);
    expect(backoffDelayMs(3, config, minJitter)).toBe(2000);
  });

  it('never exceeds the cap, however many attempts have passed', () => {
    expect(backoffDelayMs(20, config, () => 1)).toBe(30000);
    expect(backoffDelayMs(50, config, () => 1)).toBe(30000);
  });

  it('always lands between half the cap and the cap once saturated', () => {
    for (let i = 0; i < 100; i += 1) {
      const delay = backoffDelayMs(10, config);
      expect(delay).toBeGreaterThanOrEqual(15000);
      expect(delay).toBeLessThanOrEqual(30000);
    }
  });
});
