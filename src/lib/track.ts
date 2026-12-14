/**
 * Analytics stub (P13). No backend yet: logs to console in development,
 * no-op otherwise. Call sites stay instrumented so a provider can be dropped in.
 */
export function track(event: string, props?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'development') {
    console.debug('[track]', event, props ?? {});
  }
}
