import type { ISeriesPrimitive, IPrimitivePaneRenderer, IPrimitivePaneView, SeriesAttachedParameter, Time } from 'lightweight-charts';
import type { Drawing } from '@/lib/types';

interface Point { x: number; y: number }
interface Colors { line: string; selected: string }

/** Lines and zones drawn on a chart. They live inside the chart, so they follow every zoom, pan and price drag. */
export class DrawingsLayer implements ISeriesPrimitive<Time> {
  private chart: SeriesAttachedParameter<Time> | null = null;
  private drawings: Drawing[] = [];
  private selected: string | null = null;
  private times: number[] = [];

  constructor(private readonly colors: Colors) {}

  attached(param: SeriesAttachedParameter<Time>) { this.chart = param; }
  detached() { this.chart = null; }

  update(drawings: Drawing[], selected: string | null, times: number[]) {
    this.drawings = drawings;
    this.selected = selected;
    this.times = times;
    this.chart?.requestUpdate();
  }

  paneViews(): readonly IPrimitivePaneView[] {
    const renderer: IPrimitivePaneRenderer = {
      draw: target => target.useMediaCoordinateSpace(({ context, mediaSize }) => {
        for (const d of this.drawings) this.paint(context, mediaSize.width, d);
      }),
    };
    return [{ renderer: () => renderer }];
  }

  private x(time: number): number | null {
    if (!this.chart || !this.times.length) return null;
    // After a change of candle length the exact time may not exist, so use the candle that contains it.
    let low = 0;
    let high = this.times.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (this.times[mid] <= time) low = mid;
      else high = mid - 1;
    }
    return this.chart.chart.timeScale().timeToCoordinate(this.times[low] as Time);
  }

  private point(p: { time: number; price: number }): Point | null {
    const x = this.x(p.time);
    const y = this.chart?.series.priceToCoordinate(p.price) ?? null;
    return x === null || y === null ? null : { x, y };
  }

  private paint(ctx: CanvasRenderingContext2D, width: number, d: Drawing) {
    const active = d.id === this.selected;
    ctx.save();
    ctx.strokeStyle = active ? this.colors.selected : this.colors.line;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = active ? 2 : 1.5;
    ctx.beginPath();
    if (d.type === 'horizontal') {
      const y = this.chart?.series.priceToCoordinate(d.price) ?? null;
      if (y !== null) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else {
      const a = this.point(d.p1);
      const b = this.point(d.p2);
      if (a && b && d.type === 'trendline') {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        for (const p of [a, b]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (a && b) {
        // A zone runs on to the right edge: it matters until price comes back to it.
        const left = Math.min(a.x, b.x);
        const top = Math.min(a.y, b.y);
        ctx.rect(left, top, Math.max(width - left, 1), Math.max(Math.abs(a.y - b.y), 1));
        ctx.globalAlpha = 0.12;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = active ? 1.5 : 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** The drawing under the pointer, newest first. */
  find(x: number, y: number, reach = 7): string | null {
    for (const d of [...this.drawings].reverse()) {
      if (d.type === 'horizontal') {
        const line = this.chart?.series.priceToCoordinate(d.price) ?? null;
        if (line !== null && Math.abs(line - y) <= reach) return d.id;
        continue;
      }
      const a = this.point(d.p1);
      const b = this.point(d.p2);
      if (!a || !b) continue;
      if (d.type === 'zone') {
        const inside = x >= Math.min(a.x, b.x) && y >= Math.min(a.y, b.y) - 2 && y <= Math.max(a.y, b.y) + 2;
        if (inside) return d.id;
        continue;
      }
      const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      const t = length ? Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / length)) : 0;
      if (Math.hypot(x - a.x - t * (b.x - a.x), y - a.y - t * (b.y - a.y)) <= reach) return d.id;
    }
    return null;
  }
}
