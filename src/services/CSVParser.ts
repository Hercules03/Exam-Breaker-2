import { Question, ParseError } from '../types/index';

export interface ParseResult {
  questions: Question[];
  errors: ParseError[];
}

const VALID_ANSWERS = ['A', 'B', 'C', 'D'];

/** Lowercase and drop spacing/punctuation, so header spellings can be compared. */
function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Spellings accepted for the flashcard keywords column. Flashcards are built
 * from it, so a header this parser does not recognise means no cards at all.
 */
const KEYWORD_COLUMN_ALIASES = ['key words', 'keywords', 'keyword'];

/** Columns the v2 format must carry, with the spellings accepted for each. */
const REQUIRED_HEADERS: { label: string; aliases: string[] }[] = [
  { label: 'No.', aliases: ['no.', 'no'] },
  { label: 'Question', aliases: ['question'] },
  { label: 'OptionA', aliases: ['optiona'] },
  { label: 'OptionB', aliases: ['optionb'] },
  { label: 'OptionC', aliases: ['optionc'] },
  { label: 'OptionD', aliases: ['optiond'] },
  { label: 'Answer', aliases: ['answer'] },
  { label: 'Why the answer is correct', aliases: ['why the answer is correct'] },
  { label: 'Why others are incorrect', aliases: ['why others are incorrect'] },
];

export class CSVParser {
  /**
   * Parse CSV content and return questions with errors
   */
  static parseCSV(content: string): ParseResult {
    const questions: Question[] = [];
    const errors: ParseError[] = [];

    try {
      // Validate encoding
      const decoder = new TextDecoder('utf-8');
      try {
        decoder.decode(new TextEncoder().encode(content));
      } catch (err) {
        errors.push({
          type: 'encodingError',
          details: 'File is not valid UTF-8 encoded',
        });
        return { questions, errors };
      }

      // Parse all CSV rows (handles multi-line quoted fields)
      const rows = this.parseCSVContent(content);

      if (rows.length < 2) {
        errors.push({
          type: 'malformedRow',
          row: 0,
        });
        return { questions, errors };
      }

      // Parse header
      const headers = rows[0];
      const normalized = headers.map((h) => h.toLowerCase().trim());

      // Validate v2 format, naming exactly which columns are absent so the
      // error screen can tell the user what to fix.
      const missing = REQUIRED_HEADERS.filter(
        (required) => !required.aliases.some((alias) => normalized.includes(alias))
      ).map((required) => required.label);

      if (missing.length > 0) {
        errors.push({ type: 'headerMismatch', missing, found: headers.map((h) => h.trim()) });
        return { questions, errors };
      }

      // Create field index map
      const fieldIndex: { [key: string]: number } = {};
      headers.forEach((header, index) => {
        const raw = header.toLowerCase().trim();
        if (!(raw in fieldIndex)) fieldIndex[raw] = index;
        // Also register a spacing- and punctuation-insensitive form, so
        // "Key words", "Key_Words" and "keywords" all resolve to one column.
        const normalized = normalizeHeader(header);
        if (normalized && !(normalized in fieldIndex)) fieldIndex[normalized] = index;
      });

      // Parse data rows
      for (let rowNum = 1; rowNum < rows.length; rowNum++) {
        const fields = rows[rowNum];
        const row = rowNum + 1;

        try {
          this.parseRow(fields, fieldIndex, row, questions, errors);
        } catch (err) {
          errors.push({ type: 'malformedRow', row });
        }
      }

      return { questions, errors };
    } catch (err) {
      errors.push({
        type: 'encodingError',
        details: `Parsing failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      });
      return { questions, errors };
    }
  }

  /**
   * Parse CSV content handling multi-line quoted fields
   */
  private static parseCSVContent(content: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let insideQuotes = false;

    for (let i = 0; i < content.length; i++) {
      const char = content[i];
      const nextChar = content[i + 1];

      if (char === '"') {
        if (insideQuotes && nextChar === '"') {
          currentField += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === ',' && !insideQuotes) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if ((char === '\n' || char === '\r') && !insideQuotes) {
        if (currentField.trim() || currentRow.length > 0) {
          currentRow.push(currentField.trim());
          if (currentRow.some((field) => field.length > 0)) {
            rows.push(currentRow);
          }
          currentRow = [];
          currentField = '';
        }
        if (char === '\r' && nextChar === '\n') {
          i++;
        }
      } else {
        currentField += char;
      }
    }

    if (currentField.trim() || currentRow.length > 0) {
      currentRow.push(currentField.trim());
      if (currentRow.some((field) => field.length > 0)) {
        rows.push(currentRow);
      }
    }

    return rows;
  }

  /**
   * Parse a single row into a Question
   */
  private static parseRow(
    fields: string[],
    fieldIndex: { [key: string]: number },
    row: number,
    questions: Question[],
    errors: ParseError[]
  ): void {
    const id = this.getField(fields, fieldIndex, 'no.') || this.getField(fields, fieldIndex, 'no');
    const stem = this.getField(fields, fieldIndex, 'question');
    const optionA = this.getField(fields, fieldIndex, 'optiona');
    const optionB = this.getField(fields, fieldIndex, 'optionb');
    const optionC = this.getField(fields, fieldIndex, 'optionc');
    const optionD = this.getField(fields, fieldIndex, 'optiond');
    const correctAnswer = this.getField(fields, fieldIndex, 'answer');
    const domain = this.getField(fields, fieldIndex, 'domain');
    const domainName = this.getField(fields, fieldIndex, 'name of domain');
    const simplified = this.getField(fields, fieldIndex, 'simplified');
    const whyCorrect = this.getField(fields, fieldIndex, 'why the answer is correct');
    const whyIncorrect = this.getField(fields, fieldIndex, 'why others are incorrect');
    const keywords = this.getFieldAny(fields, fieldIndex, KEYWORD_COLUMN_ALIASES);
    const fullQuestion = this.getField(fields, fieldIndex, 'full_question');

    if (!id) { errors.push({ type: 'missingFieldId', row }); return; }
    if (!stem) { errors.push({ type: 'missingFieldQuestion', row }); return; }
    if (!optionA || !optionB || !optionC || !optionD) { errors.push({ type: 'missingFieldAnswer', row }); return; }
    // Support single ("B") or multiple ("A,B,D") answers
    const answerParts = correctAnswer
      ? correctAnswer.toUpperCase().split(/[,\s]+/).map(a => a.trim()).filter(Boolean)
      : [];
    if (answerParts.length === 0 || !answerParts.every(a => VALID_ANSWERS.includes(a))) {
      errors.push({ type: 'invalidAnswerFormat', row, value: correctAnswer || '' }); return;
    }
    if (!domain) { errors.push({ type: 'missingFieldDomain', row }); return; }

    const question: Question = {
      id: parseInt(id, 10),
      stem: stem.trim(),
      optionA: optionA.trim(),
      optionB: optionB.trim(),
      optionC: optionC.trim(),
      optionD: optionD.trim(),
      correctAnswer: answerParts.join(','),
      domain: domain.trim(),
      domainName: (domainName || '').trim(),
      simplified: (simplified || '').trim(),
      whyCorrect: (whyCorrect || '').trim(),
      whyIncorrect: (whyIncorrect || '').trim(),
      keywords: (keywords || '').trim(),
      fullQuestion: (fullQuestion || '').trim(),
      createdAt: new Date(),
    };

    questions.push(question);
  }

  /**
   * First non-empty value among several accepted column names.
   *
   * Optional columns get spelled a few different ways in the wild, and a miss
   * here is silent — the question imports fine and just quietly carries no
   * data for that field.
   */
  private static getFieldAny(
    fields: string[],
    fieldIndex: { [key: string]: number },
    fieldNames: string[]
  ): string {
    for (const name of fieldNames) {
      const value = this.getField(fields, fieldIndex, name);
      if (value.trim()) return value;
    }
    return '';
  }

  /**
   * Get field value from parsed row
   */
  private static getField(
    fields: string[],
    fieldIndex: { [key: string]: number },
    fieldName: string
  ): string {
    const index = fieldIndex[fieldName.toLowerCase()];
    if (index === undefined || index >= fields.length) {
      return '';
    }
    return fields[index] || '';
  }
}
