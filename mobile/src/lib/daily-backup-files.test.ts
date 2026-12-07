import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dailyBackupDate, dailyBackupName, staleDailyBackups } from '@/lib/daily-backup-files';

test('daily backup names carry their date', () => {
  assert.equal(dailyBackupName('2026-12-07'), 'spendtrak-daily-2026-12-07.json');
  assert.equal(dailyBackupDate('spendtrak-daily-2026-12-07.json'), '2026-12-07');
  assert.equal(dailyBackupDate('spendtrak-backup-2026-12-07-2141.json'), null);
  assert.equal(dailyBackupDate('spendtrak-daily-2026-12-07 (1).json'), null);
});

test('only the newest daily backups are kept, and other files are never touched', () => {
  const days = Array.from({ length: 9 }, (_, i) => dailyBackupName(`2026-12-0${i + 1}`));
  const names = ['spendtrak-backup-2026-11-30-0900.json', 'notes.txt', ...days];
  assert.deepEqual(staleDailyBackups(names, 7), [dailyBackupName('2026-12-02'), dailyBackupName('2026-12-01')]);
  assert.deepEqual(staleDailyBackups(days.slice(0, 3), 7), []);
});
