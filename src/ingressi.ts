/** Tastiera e gamepad → comandi analogici. */
import type { Comandi } from './nucleo/auto';
import { COMANDI, SENSIBILITA } from './nucleo/configAuto';
import { opzioni } from './preferenze';
import { limita } from './nucleo/mate';

type Azione = 'rientra' | 'ricomincia' | 'vista' | 'pausa' | 'cambio' | 'misure' | 'conferma';
const TASTI: Record<string, Azione> = { KeyR: 'rientra', Backspace: 'ricomincia', KeyC: 'vista', Escape: 'pausa', KeyT: 'cambio', KeyP: 'misure', Enter: 'conferma' };
const PAD: Record<number, Azione> = { 3: 'rientra', 8: 'ricomincia', 5: 'vista', 9: 'pausa', 0: 'conferma' };
export class Ingressi {
  private readonly giu = new Set<string>(); private readonly prima = new Set<number>(); private s = 0; private g = 0; private f = 0; pad = false;
  constructor(private readonly su: (a: Azione) => void) {
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space|Backspace)/.test(e.code)) e.preventDefault(); if (!e.repeat && TASTI[e.code]) su(TASTI[e.code]!); this.giu.add(e.code); });
    addEventListener('keyup', (e) => this.giu.delete(e.code)); addEventListener('blur', () => this.giu.clear());
  }
  leggi(dt: number): Comandi {
    const sens = SENSIBILITA[opzioni.guida];
    const t = (...k: string[]): number => (k.some((c) => this.giu.has(c)) ? 1 : 0), p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.mapping === 'standard'), v = (n: number): number => p?.buttons[n]?.value ?? 0;
    if (p) p.buttons.forEach((b, i) => { if (b.pressed && !this.prima.has(i)) { this.prima.add(i); if (PAD[i]) this.su(PAD[i]!); } else if (!b.pressed) this.prima.delete(i); });
    const x = p?.axes[0] ?? 0, asse = Math.abs(x) > 0.1 ? -Math.sign(x) * ((Math.abs(x) - 0.1) / 0.9) ** sens.stick : 0; if (asse || v(6) || v(7)) this.pad = true; else if (this.giu.size) this.pad = false;
    if (this.pad) return { sterzo: asse, gas: v(7), freno: v(6), mano: v(0), su: !!v(1), giu: !!v(2) };
    const m = t('ArrowLeft', 'KeyA') - t('ArrowRight', 'KeyD'), verso = (a: number, b: number, r: number): number => a + limita(b - a, -r * dt, r * dt);
    this.s = verso(this.s, m, m === 0 || m * this.s < 0 ? COMANDI.ritorno : COMANDI.sterzo * sens.rapidita); this.g = verso(this.g, t('ArrowUp', 'KeyW'), COMANDI.gas); this.f = verso(this.f, t('ArrowDown', 'KeyS'), COMANDI.freno);
    return { sterzo: this.s, gas: this.g, freno: this.f, mano: t('Space'), su: !!t('KeyE'), giu: !!t('KeyQ') };
  }
}
