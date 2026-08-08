import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Mock SpeechRecognition global browser API
  await page.addInitScript(() => {
    window.SpeechRecognition = function() {
      this.start = () => {};
      this.stop = () => {};
      this.abort = () => {};
    };
    window.webkitSpeechRecognition = window.SpeechRecognition;
  });

  // Enable API route mocking — single combined endpoint (topic + image)
  await page.route('**/api/analyze', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        topic: 'Photosynthesis',
        search_query: 'photosynthesis',
        fun_fact: 'Chlorophyll absorbs red and blue light but reflects green light.',
        confidence: 0.95,
        image: null,
        offline: true
      })
    });
  });

  await page.route('**/api/summarize', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        summary: 'Today we learned about photosynthesis, the biological process by which green plants utilize solar energy from sunlight to synthesize glucose and oxygen from carbon dioxide and water.',
        key_points: [
          'Chlorophyll absorbs red and blue light.',
          'Water and carbon dioxide are converted into glucose.',
          'Oxygen is released as a byproduct.'
        ],
        quiz: [{
          question: 'What pigment absorbs light in plants?',
          options: ['Carotene', 'Chlorophyll', 'Anthocyanin', 'Melanin'],
          answer: 'Chlorophyll',
          source_excerpt: 'Chlorophyll absorbs red and blue light.'
        }]
      })
    });
  });
});

test('1. App loads and shows controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('button:has-text("Start Lecture")')).toBeVisible();
  await expect(page.locator('button:has-text("Pause Lecture")')).toBeVisible();
});

test('2. Start transitions UI and can simulate speech', async ({ page }) => {
  await page.goto('/');
  const startBtn = page.locator('button:has-text("Start Lecture")');
  await startBtn.click();

  // Status indicator should show LIVE
  await expect(page.locator('text=● LIVE')).toBeVisible();

  // Can click the Photosynthesis preset to inject text
  const presetBtn = page.locator('button:has-text("Photosynthesis")');
  await presetBtn.click();

  // The transcript box should have content
  await expect(page.locator('.transcript-text')).toContainText('photosynthesis');
});

test('3. End Session & Summarize displays SummaryScreen and source_excerpt', async ({ page }) => {
  await page.goto('/');
  await page.locator('button:has-text("Start Lecture")').click();
  await page.locator('button:has-text("Photosynthesis")').click();

  // Click End Session & Summarize
  const endBtn = page.locator('button:has-text("End Session & Summarize")');
  await expect(endBtn).toBeVisible();
  await endBtn.click();

  // Should show the Session Review screen
  await expect(page.locator('h1.summary-page-title')).toContainText('Session Review');

  // Should show the quiz question
  await expect(page.locator('text=What pigment absorbs light in plants?')).toBeVisible();

  // Should display the source_excerpt grounding text
  await expect(page.locator('text=Based on: "Chlorophyll absorbs red and blue light."')).toBeVisible();
});
