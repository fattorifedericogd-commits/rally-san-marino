import { expect, it } from 'vitest';
import { indirizzoNuovo } from '../src/versione';
it('si riapre solo se il sito ha una versione più recente, tenendo la tappa e senza girare a vuoto', () => {
  const qui = 'https://x.it/rally/?tappa=giro-libero', n = indirizzoNuovo('2026-12-01T10:00', '2026-12-26T18:11', qui)!; expect(new URL(n).searchParams.get('tappa')).toBe('giro-libero'); expect(new URL(n).searchParams.get('v')).toBe('2026-12-26T18:11');
  expect(indirizzoNuovo('2026-12-01T10:00', '2026-12-26T18:11', n)).toBeNull(); expect(indirizzoNuovo('2026-12-26T18:11', '2026-12-26T18:11', qui)).toBeNull(); expect(indirizzoNuovo('2026-12-26T18:11', '2026-12-01T10:00', qui)).toBeNull(); expect(indirizzoNuovo('2026-12-01T10:00', 'javascript:1', qui)).toBeNull();
});
