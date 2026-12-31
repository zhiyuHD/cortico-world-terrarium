import { expect, it, vi } from 'vitest';
import type { WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import { createSyncControls } from '../webui/sync.ts';

it.each(['zh', 'en'])('shows local mode instead of stale sync errors (%s)', async language => {
  const status = { textContent: '', setAttribute() {} };
  const button = { disabled: false, hidden: false, onClick() {} };
  const el = { dataset: { state: '' }, append() {} };
  let reject: (error: Error) => void;
  const invoke = vi.fn(() => new Promise<void>((_, onError) => { reject = onError; }));
  const ctx = {
    language, invoke, signal: new AbortController().signal,
    ui: {
      h: (_tag: string, name: string) => name === 'terrarium-sync' ? el : status,
      button: (_label: string, options: { onClick: () => void }) => Object.assign(button, options),
    },
  } as unknown as WebUiPanelContext;
  const controls = createSyncControls(ctx, async () => {});
  const failed = { state: 'error', mode: 'full', clientVersion: 'test', consecutiveFailures: 1, lastError: 'HTTP 530' } as const;
  controls.update(failed, true, true);
  expect(el.dataset.state).toBe('offline');
  expect(status.textContent).toBe(language === 'zh' ? '离线模式 · 本地运行正常' : 'Offline mode · Running locally');
  expect(button.hidden && button.disabled).toBe(true);
  button.onClick();
  expect(invoke).not.toHaveBeenCalled();

  controls.update(failed, true, false);
  expect(status.textContent).toContain('HTTP 530');
  expect(button.hidden || button.disabled).toBe(false);

  button.onClick();
  expect(invoke).toHaveBeenCalledOnce();
  controls.update(failed, true, true);
  reject!(new Error('late failure'));
  await Promise.resolve();
  expect(el.dataset.state).toBe('offline');
  expect(status.textContent).not.toContain('late failure');
  expect(button.hidden && button.disabled).toBe(true);

  controls.update(failed, true, false);
  button.onClick();
  controls.update(failed, true, true);
  controls.update({ ...failed, state: 'synced' }, true, false);
  reject!(new Error('old offline session'));
  await Promise.resolve();
  expect(el.dataset.state).toBe('synced');
  expect(status.textContent).not.toContain('old offline session');
  expect(button.hidden || button.disabled).toBe(false);

  controls.update({ ...failed, state: 'disabled' }, true);
  expect(el.dataset.state).toBe('disabled');
  expect(button.hidden).toBe(false);
  expect(button.disabled).toBe(true);
});
