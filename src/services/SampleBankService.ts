import { ImportService } from './ImportService';

/** Files shipped with the app, resolved against the deployed base path. */
const SAMPLE_PATH = 'sample-cissp.csv';
const TEMPLATE_PATH = 'template.csv';

export const SAMPLE_BANK_LABEL = 'CISSP sample';

function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}${file}`;
}

export class SampleBankService {
  /** Import the bundled sample bank so a new user has something to answer. */
  static async load(): Promise<{ questionsImported: number; questionsSkipped: number }> {
    const response = await fetch(assetUrl(SAMPLE_PATH));
    if (!response.ok) {
      throw new Error('The sample bank could not be loaded.');
    }
    const text = await response.text();
    const file = new File([text], 'sample-cissp.csv', { type: 'text/csv' });
    const result = await ImportService.importFromFile(file);
    return {
      questionsImported: result.questionsImported,
      questionsSkipped: result.questionsSkipped,
    };
  }

  static downloadTemplate(): void {
    const link = document.createElement('a');
    link.href = assetUrl(TEMPLATE_PATH);
    link.download = 'exam-breaker-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
