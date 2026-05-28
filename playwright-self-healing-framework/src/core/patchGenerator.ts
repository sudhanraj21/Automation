import { HealingResult } from './smartLocator';
import fs from 'fs-extra';
import path from 'path';
import { Logger } from '../utils/logger';

export interface PatchEntry {
  originalLocator: string;
  replacementLocator: string;
  strategy: string;
  confidence: number;
  filePath?: string;
}

export class PatchGenerator {
  private logger: Logger;

  constructor() {
    this.logger = Logger.getInstance();
  }

  async generatePatch(healings: HealingResult[]): Promise<string> {
    const patches = healings.map((h) => ({
      originalLocator: h.originalLocator,
      replacementLocator: h.healedLocator,
      strategy: h.strategy,
      confidence: h.confidence,
    }));

    const patchDir = path.resolve(__dirname, '../../patches');
    fs.ensureDirSync(patchDir);

    const patchPath = path.join(patchDir, `locator-fix-${Date.now()}.patch`);
    const unifiedDiff = this.generateUnifiedDiff(patches);
    fs.writeFileSync(patchPath, unifiedDiff);

    this.logger.info(`Patch file generated: ${patchPath}`);
    return patchPath;
  }

  private generateUnifiedDiff(patches: PatchEntry[]): string {
    let diff = `Self-Healing Framework - Locator Patch\n`;
    diff += `========================================\n`;
    diff += `Generated: ${new Date().toISOString()}\n`;
    diff += `Total patches: ${patches.length}\n\n`;

    for (const patch of patches) {
      diff += `--- Original Locator\n`;
      diff += `+++ Healed Locator\n`;
      diff += `@@ -1 +1 @@\n`;
      diff += `-${patch.originalLocator}\n`;
      diff += `+${patch.replacementLocator}\n`;
      diff += `\\ Strategy: ${patch.strategy} | Confidence: ${(patch.confidence * 100).toFixed(0)}%\n\n`;
    }

    return diff;
  }

  async applyPatch(patchPath: string, targetDir: string): Promise<number> {
    this.logger.info(`Applying patch ${patchPath} to ${targetDir}`);
    const patches = this.parsePatch(patchPath);
    let appliedCount = 0;

    for (const patch of patches) {
      const files = await this.findFilesContaining(targetDir, patch.originalLocator);
      for (const file of files) {
        let content = await fs.readFile(file, 'utf-8');
        if (content.includes(patch.originalLocator)) {
          content = content.split(patch.originalLocator).join(patch.replacementLocator);
          await fs.writeFile(file, content);
          appliedCount++;
          this.logger.info(`Applied patch in ${file}: ${patch.originalLocator} -> ${patch.replacementLocator}`);
        }
      }
    }

    return appliedCount;
  }

  private parsePatch(patchPath: string): PatchEntry[] {
    const content = fs.readFileSync(patchPath, 'utf-8');
    const patches: PatchEntry[] = [];
    const lines = content.split('\n');

    let currentOriginal = '';
    let currentReplacement = '';

    for (const line of lines) {
      if (line.startsWith('-') && !line.startsWith('---')) {
        currentOriginal = line.substring(1);
      } else if (line.startsWith('+') && !line.startsWith('+++')) {
        currentReplacement = line.substring(1);
      } else if (line.startsWith('\\ Strategy:')) {
        const match = line.match(/Strategy: (\S+) \| Confidence: (\d+)%/);
        if (match && currentOriginal && currentReplacement) {
          patches.push({
            originalLocator: currentOriginal.trim(),
            replacementLocator: currentReplacement.trim(),
            strategy: match[1],
            confidence: parseInt(match[2]) / 100,
          });
          currentOriginal = '';
          currentReplacement = '';
        }
      }
    }

    return patches;
  }

  private async findFilesContaining(dir: string, searchStr: string): Promise<string[]> {
    const results: string[][] = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('node_modules') && !entry.name.startsWith('.')) {
        const subResults = await this.findFilesContaining(fullPath, searchStr);
        results.push(subResults);
      } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.spec.ts'))) {
        const content = await fs.readFile(fullPath, 'utf-8');
        if (content.includes(searchStr)) {
          results.push([fullPath]);
        }
      }
    }

    return results.flat();
  }
}
