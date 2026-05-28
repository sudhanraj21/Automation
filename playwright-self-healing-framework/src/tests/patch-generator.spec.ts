import { test, expect } from '@playwright/test';
import { PatchGenerator } from '../core/patchGenerator';
import { HealingResult } from '../core/smartLocator';
import fs from 'fs-extra';
import path from 'path';

test.describe('Patch Generator @healing', () => {
  let patchGen: PatchGenerator;
  const testDir = path.resolve(__dirname, '../../test-patches');

  test.beforeAll(async () => {
    patchGen = new PatchGenerator();
    await fs.ensureDir(testDir);
  });

  test.afterAll(async () => {
    await fs.remove(testDir);
  });

  test('PG-001: Generate patch from healing results', async () => {
    const healings: HealingResult[] = [
      {
        originalLocator: '#submit-btn',
        healedLocator: "[data-testid='submit']",
        strategy: 'data-testid',
        confidence: 0.85,
        success: true,
        timestamp: new Date().toISOString(),
      },
      {
        originalLocator: '.old-button-class',
        healedLocator: '[aria-label="Submit"]',
        strategy: 'aria-label',
        confidence: 0.75,
        success: true,
        timestamp: new Date().toISOString(),
      },
    ];

    const patchPath = await patchGen.generatePatch(healings);
    expect(fs.existsSync(patchPath)).toBe(true);

    const content = fs.readFileSync(patchPath, 'utf-8');
    expect(content).toContain('#submit-btn');
    expect(content).toContain("[data-testid='submit']");
    expect(content).toContain('.old-button-class');
    expect(content).toContain('[aria-label="Submit"]');

    await fs.remove(patchPath);
  });

  test('PG-002: Apply patch to test files', async () => {
    const testFile = path.join(testDir, 'test-locators.ts');
    await fs.writeFile(
      testFile,
      `const submitBtn = '#submit-btn';\nconst oldBtn = '.old-button-class';\n`,
    );

    const healings: HealingResult[] = [
      {
        originalLocator: '#submit-btn',
        healedLocator: "[data-testid='submit']",
        strategy: 'data-testid',
        confidence: 0.85,
        success: true,
        timestamp: new Date().toISOString(),
      },
    ];

    const patchPath = await patchGen.generatePatch(healings);
    const appliedCount = await patchGen.applyPatch(patchPath, testDir);

    expect(appliedCount).toBeGreaterThan(0);

    const updatedContent = await fs.readFile(testFile, 'utf-8');
    expect(updatedContent).toContain("[data-testid='submit']");
    expect(updatedContent).not.toContain("'#submit-btn'");

    await fs.remove(testFile);
    await fs.remove(patchPath);
  });
});
