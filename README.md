# Exam Breaker 2

Exam Breaker is a mobile-friendly study app for multiple-choice exams. Import your own question bank, drill weak areas, review key terms, and take timed adaptive mocks. Study data is stored in your browser, and the app can work offline after it has loaded.

[Open Exam Breaker on GitHub Pages](https://hercules03.github.io/Exam-Breaker-2/)

![Today dashboard with Start drill, exam readiness, and domain mastery](./screenshots/today.png)

## Start studying

1. Choose your exam profile and optionally set an exam date. Start with the bundled CISSP sample or import your own CSV.
2. Open **Today** and select **Start drill** for the recommended practice session. Use **Question bank** to search, filter, or drill selected questions.
3. After a missed answer, open **Review domain cheat sheet** in the explanation to review related terms. Close it and choose **Next question** to continue the drill.
4. For a quick review, open **Cheat sheet** from the main navigation. Use **Flashcards** for active recall with spaced-repetition grading.
5. Use **Mock exams** to run a timed adaptive simulation and review your scaled score. **Analytics** shows your activity and progress by domain.

## Cheat sheet and flashcards

Open the **Cheat sheet** tab for a quick recap before exam day. The recap shows one domain at a time, with up to three terms ranked by how many imported questions mention them in the `Key words` column. Use the domain picker or arrow buttons to switch topics. Select **View full list** to see full definitions and search within the current domain.

The cheat sheet handles plain keyword lists and term–definition pairs. It merges repeated terms with differences in case, spacing, or dash style and skips placeholders such as `N/A`. If several questions provide different definitions for the same term, it displays the most frequently supplied wording and uses the shorter wording to break a tie.

Flashcards use `Term: Definition` pairs from the same column. Review all terms, focus on a domain, or work through terms from questions that are due.

<img src="./screenshots/cheatSheet.png" width="360" alt="Mobile Cheat sheet tab showing a domain picker and three quick-review notes">

## Import a CSV

Open **Settings → Question bank** and choose a UTF-8 CSV in the v2 format. A successful import replaces the current question bank. Start with the [CSV template](./public/template.csv) or see the [bundled CISSP sample](./public/sample-cissp.csv) for multiline fields.

```csv
No.,Question,OptionA,OptionB,OptionC,OptionD,Answer,Domain,Name of domain,Simplified,Why the answer is correct,Why others are incorrect,Key words,Full_Question
1,What is the capital of France?,London,Paris,Berlin,Madrid,B,GEO,Geography,Capital of France,Paris is the capital of France.,The other cities are capitals of different countries.,"Capital city: A city that serves as the seat of government.

Paris: The capital of France.",What is the capital of France?
```

| Field | Required | Description |
| --- | --- | --- |
| `No.` | Yes | Unique numeric question ID |
| `Question` | Yes | Question text |
| `OptionA` through `OptionD` | Yes | Four answer choices |
| `Answer` | Yes | One letter such as `B`, or a quoted list such as `"A,B,D"` |
| `Domain` | Yes | Domain or topic code |
| `Name of domain` | No | Human-readable domain name |
| `Simplified` | No | A plain-language version of the question |
| `Why the answer is correct`, `Why others are incorrect` | Headers required | Explanation fields. Individual values can be blank. |
| `Key words` | No | Comma-separated terms or `Term: Definition` pairs separated by blank lines. `Keywords`, `Keyword`, and `Key_Words` also work. |
| `Full_Question` | No | Full unabridged question text |

Under **Settings → Data**, you can export or restore a JSON backup of answer history, bookmarks, mock results, and notes. Keep the question bank CSV separately so you can reimport it when moving to another browser.

## Screenshots

<details>
<summary>Question bank, answer review, mock exams, analytics, import, and settings</summary>

### Question bank

![Search, domain filters, and question rows](./screenshots/questionPage.png)

### Answer review

![Correct answer and an expandable question explanation](./screenshots/exampleQuestion.png)

### Mock exams

![Adaptive mock exam setup with time and domain controls](./screenshots/mockExams.png)

### Analytics

![Readiness and progress analytics](./screenshots/progressPage.png)

### Import during setup

![CSV upload and bundled sample selection](./screenshots/importPage.png)

### Settings

![Exam, appearance, and question bank settings](./screenshots/settingPage.png)

</details>

## Development

The app uses React, TypeScript, Vite, Tailwind CSS, Dexie over IndexedDB, and KaTeX for mathematical notation. Use Node.js 22 to match the deployment workflow.

```sh
npm ci
npm run dev
```

Run the migration check and production build locally.

```sh
npm run verify:migration
npm run build
npm run preview
```

GitHub Actions runs the migration check and build, then deploys pushes to `main` to GitHub Pages.

## License

This project is available under the MIT License.
