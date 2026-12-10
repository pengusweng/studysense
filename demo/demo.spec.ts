import { test, expect, type Page } from '@playwright/test';

async function setupAndNavigate(page: Page) {
  await page.goto('/setup');
  await page.getByRole('radio', { name: 'Yes, now and then' }).check();
  await page.getByRole('button', { name: 'Continue to the Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const nav = page.getByRole('navigation', { name: 'App', exact: true }).getByRole('link', { name: 'Study Session', exact: true });
  await expect(nav).toHaveCount(1);
  await nav.click();
  await expect(page).toHaveURL(/\/study-session$/);
  await expect(page.getByRole('heading', { name: 'Ready to study.' })).toBeVisible();
}

test('synthetic-only study session and student-directed support', async ({ page }, info) => {
  // 1. Initial navigation & verify synthetic provenance on UI
  await setupAndNavigate(page);

  // Footer data source note must explicitly show synthetic provenance
  const note = page.locator('aside[aria-label="Demo data source"]');
  await expect(note).toBeVisible();
  const noteText = await note.innerText();

  console.log(`[UI VERIFICATION] Demo data source footer:\n${noteText}`);
  expect(noteText).toContain('Synthetic Demo');
  expect(noteText).toContain('Synthetic Student 1');
  expect(noteText).toContain('Tue 24 Nov 2026');
  expect(noteText).toContain('simulated, privacy-safe');

  // Negative checks: NO human participant identifiers or historical study dates
  expect(noteText).not.toContain('SSAQS participant 01');
  expect(noteText).not.toContain('2025-02-24');
  expect(noteText).not.toContain('Mon 24 Feb 2025');

  // Screenshot 1: Synthetic study session screen
  await expect(page.getByRole('heading', { name: 'Prediction uncertain' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('synthetic-study-session.png'), fullPage: true, animations: 'disabled' });

  // 2. Inspect "About demo mode" disclosure panel
  await page.getByRole('button', { name: 'What does this mean?' }).click();
  const aboutPanel = page.locator('#demo-about');
  await expect(aboutPanel).toBeVisible();
  const aboutText = await aboutPanel.innerText();
  console.log(`[UI VERIFICATION] About demo mode panel:\n${aboutText}`);
  expect(aboutText).toContain('This demonstration uses synthetic examples.');
  expect(aboutText).toContain('No watch is paired and nothing is measured from you.');
  await aboutPanel.getByRole('button', { name: 'Close' }).click();
  await expect(aboutPanel).toHaveCount(0);

  // 3. Inspect "Change demo record" dropdown - must contain ONLY synthetic students
  await page.getByRole('button', { name: 'Change demo record' }).click();
  const changePanel = page.locator('#demo-change');
  await expect(changePanel).toBeVisible();
  const selectParticipant = changePanel.getByLabel('Example');
  const options = await selectParticipant.locator('option').allInnerTexts();
  console.log(`[UI VERIFICATION] Available demo participants: ${options.join(', ')}`);
  for (const opt of options) {
    expect(opt).toContain('Synthetic Student');
    expect(opt).not.toMatch(/participant\s*0[1-9]/);
  }
  await changePanel.getByRole('button', { name: 'Cancel' }).click();
  await expect(changePanel).toHaveCount(0);

  // 4. Request voluntary academic support
  await page.getByRole('button', { name: 'Ask for support' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: info.outputPath('support-dialog.png'), animations: 'disabled' });

  // 5. Select "Remembering information"
  await dialog.getByRole('button', { name: 'Remembering information', exact: true }).click();
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click();

  // 6. Verify strategies available
  const recallBtn = dialog.getByRole('button', { name: 'Recall practice', exact: true });
  const spreadBtn = dialog.getByRole('button', { name: 'Spread reviews out', exact: true });
  await expect(recallBtn).toBeVisible();
  await expect(spreadBtn).toBeVisible();

  // 7. Select "Recall practice" strategy
  await recallBtn.click();
  const responseText = dialog.locator('p[aria-live="polite"]');
  await expect(responseText).toHaveText('Try recalling the main points without looking. Then check your notes to see what you missed.');
  await page.screenshot({ path: info.outputPath('strategy-selected.png'), animations: 'disabled' });

  // 8. Confirm student autonomy & non-clinical boundaries
  const dialogContent = await dialog.innerText();
  expect(dialogContent.toLowerCase()).not.toContain('mandatory break');
  expect(dialogContent.toLowerCase()).not.toContain('you have anxiety');
  expect(dialogContent).toContain('StudySense is a study tool, not a counselling service.');

  // 9. Return to studying
  await dialog.getByRole('button', { name: 'Return to studying' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start studying' })).toBeEnabled();

  // 10. Direct browser negative API query check: accessing participant 1 via Next.js proxy must return 404
  const resHist = await page.evaluate(async () => {
    const res = await fetch('/api/predictions/1/2025-02-24');
    return { status: res.status };
  });
  console.log(`[UI API PROXY] Direct browser query /api/predictions/1/2025-02-24: status=${resHist.status}`);
  expect(resHist.status).toBe(404);
});
