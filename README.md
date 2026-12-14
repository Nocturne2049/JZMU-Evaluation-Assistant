# JZMU Evaluation Assistant

A userscript that helps submit course evaluations on the JZMU platform quickly.

[中文说明](README.zh-CN.md)

Version: 1.0.0

> This project is provided as-is. Read the disclaimers before using it.

## What it does

- Opens a compact helper panel on JZMU task detail pages.
- Lets you choose how each teacher is handled.
- Supports a custom reason for high-score evaluations.
- Asks you to confirm the final list before anything is submitted.
- Shows a readable submission log after confirmation.

## Installation

1. Install a userscript manager in your browser, such as Tampermonkey or ScriptCat.
2. Create a new script.
3. Copy the full content of `JZMU-Evaluation-Assistant.user.js` into the script editor.
4. Save and enable the script.
5. Log in to the JZMU platform and open a course evaluation task detail page.

The floating button appears only on task detail pages and evaluation pages. It is hidden on the task list home page.

## How to use

1. Open a course evaluation task detail page.
2. Click the floating **评教助手** button on the right side of the page. The button can be dragged if it is in the way.
3. Read the notes at the top of the panel carefully.
4. Use **全部评教** to select or deselect every selectable course. You can still change individual courses afterwards.
5. For each teacher, choose one of the following options.
6. If you want a custom high-score reason, enable **自定义高分评教原因** near the bottom and enter your text. If it is off, the reason submitted will be `无`.
7. Click **提交**.
8. Review the confirmation window, then click **确认提交**.
9. After completion, refresh the original JZMU page to see updated evaluation status.

## Option meanings

- **一键满分**: Submit a full-score evaluation for that teacher.
- **忽略问卷**: Mark the teacher as having ignored the questionnaire. This is treated as completed and is not the same as doing nothing.
- **不评教**: Do not process this teacher at all and skip the evaluation completely.

## Custom reason

- The custom reason is used only for **一键满分**.
- When the switch is off, the text box is disabled and the submitted reason is `无`.
- When the switch is on, the text you enter is used as the submitted reason.
- Your switch and text are saved locally in the browser.

## Before you submit

- Check that the correct task and questionnaire are open.
- Check every teacher name and selected option.
- Remember that submission cannot be undone from this tool.
- Refresh the original page after completion to update the displayed status.

## Frequently asked questions

### The floating button does not appear

Open a task detail page or an evaluation page. The button is intentionally hidden on the task list home page and other unrelated pages.

### A course is shown as completed

Completed courses are displayed for reference. They do not have a **评教** checkbox and are not included in the submission plan.

### The page status did not update after submission

Refresh the original JZMU page. The helper does not refresh the page for you.

### I changed a teacher after generating a plan

Close the confirmation window, change the option, and click **提交** again to generate a new plan.

## Disclaimer

- This tool has only been tested for undergraduate evaluation on the JZMU platform.
- Testing was performed on 2026-12-14. If the platform, questionnaire, or page structure changes later, the tool may stop working, behave unexpectedly, or become blocked.
- No guarantee is provided that this tool will continue to work in the future.
- No guarantee is provided that this tool is compatible with every account, browser, course, questionnaire, or platform update.
- This tool is provided for convenience only. It is not affiliated with, endorsed by, or officially supported by JZMU or any related organization.
- You are solely responsible for checking the teacher list, selected options, custom reason, and final confirmation window before submitting.
- Submission actions may be irreversible. Once submitted, evaluations may not be editable or retractable.
- Any consequences arising from the use or misuse of this tool are solely your own responsibility.
- The author and contributors are not responsible for academic, administrative, financial, legal, or other outcomes caused by using this tool.
- The author and contributors are not responsible for account restrictions, data loss, browser issues, platform errors, failed submissions, duplicate submissions, or incorrect submissions.
- Do not use this tool if you are unsure about the selected options or if you are not allowed to use browser extensions or userscripts in your environment.
- Use this tool at your own risk.
- By using this tool, you acknowledge that you have read and understood these disclaimers.

## Version

Ver 1.0.0
