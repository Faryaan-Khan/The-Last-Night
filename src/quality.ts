/**
 * How sharp the film is drawn. It starts high and settles on the best step the machine holds at full speed. It never stays soft for nothing:
 * a few late frames do not keep it down, a step that was too heavy in one part of the film gets a new chance in the next, and where a softer
 * picture brings no speed (a browser that saves power shows 30 pictures a second whatever they cost) it goes back to the sharp one.
 */
const SHARP = 1;
export class Quality {
  level = SHARP; private ceiling = 0; private smooth = 0; private rose = false; private seen = 0; private bad = 0; private spent = 0; private part = 0;
  /** late windows a softer picture did not cure; how long a frame took there, and the step, while the sharp one is on trial; seconds left before the next judgement of that kind */ private low = 0; private trial = 0; private back = 0; private rest = 0; private wait = 45;
  constructor(private last: number, private parts: number[]) {}
  /** One frame, how long it took in seconds and where the film is. Says whether the step changed. */
  frame(raw: number, at: number): boolean {
    const old = this.level, part = this.parts.filter(p => at >= p).length; this.rest -= raw;
    if (part !== this.part) { this.part = part; this.ceiling = this.smooth = 0; }
    this.seen++; this.spent += raw; if (raw > .0215) this.bad++;
    // a machine at under half speed is not left to struggle down one step at a time: it takes two at once, after a third of the wait
    if (!this.trial && this.rest <= 0 && this.seen === 16 && this.spent > .62 && this.level < this.last) { this.down(2); this.clear(); }
    else if (this.seen >= 50) { this.judge(this.spent / this.seen); this.clear(); }
    return this.level !== old;
  }
  private judge(mean: number) {
    if (this.trial) { // the sharp picture was tried again: it stays if it is about as quick as the soft one
      if (mean > this.trial * 1.15) this.level = this.back; this.trial = this.low = 0; this.rest = this.wait; this.wait *= 4;
    } else if (this.bad > 22) {
      this.smooth = 0;
      if (this.level < this.last) { if (this.rest <= 0) this.down(1); }
      else this.doubt(mean, 2);
    } else if (this.bad < 9) { // after three smooth seconds one step sharper, and not again in this part of the film a step that proved too heavy
      this.low = 0; if (++this.smooth >= (this.ceiling ? 7 : 3)) { this.rose = this.level > this.ceiling; if (this.rose) this.level--; this.smooth = 0; }
    } else { this.smooth = 0; this.doubt(mean, 3); }
  }
  private doubt(mean: number, n: number) { if (this.level > SHARP && ++this.low >= n && this.rest <= 0 && mean < .045) { this.trial = mean; this.back = this.level; this.level = SHARP; } }
  private down(n: number) { if (this.rose) this.ceiling = this.level + 1; this.smooth = 0; this.rose = false; this.level = Math.min(this.last, this.level + n); }
  private clear() { this.seen = this.bad = this.spent = 0; }
}
