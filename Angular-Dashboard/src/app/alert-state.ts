import { SensorChannel, SensorState } from './dashboard.model';

/**
 * One alert per alarm: only a channel turning abnormal from normal is new.
 * Switching between 警報 and 異常 is the same alarm; recovery permits a later
 * new alert.
 */
export class AlarmTracker {
  private states = new Map<string, SensorState>();
  private syncFailed = false;

  collect(channels: SensorChannel[], state: (channel: SensorChannel) => SensorState): SensorChannel[] {
    const changed = channels.filter(channel => {
      const next = state(channel);
      const previous = this.states.get(channel.id);
      return next !== 'ok' && (previous === undefined || previous === 'ok');
    });
    this.states = new Map(channels.map(channel => [channel.id, state(channel)]));
    this.syncFailed = false;
    return changed;
  }

  fail(): boolean { const first = !this.syncFailed; this.syncFailed = true; return first; }
  reset(): void { this.states.clear(); this.syncFailed = false; }
}
