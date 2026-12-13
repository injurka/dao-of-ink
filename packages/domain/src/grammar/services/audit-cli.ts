/* eslint-disable no-console */
import { auditGrammar } from './grammar-audit'

const report = auditGrammar()

console.log(`Формул: ${report.formulas}`)
console.log(`Лексем: ${report.lexemes}`)
console.log(`Уроков: ${report.lessons.length}`)
console.log(`Не прошли: ${report.lessons.filter(lesson => !lesson.valid || !lesson.freehand).length}`)
console.log(`Не разобрались без трафарета: ${report.lessons.filter(lesson => !lesson.freehand).length}`)
console.log(`В уроках и примерах: ${report.lessonLexemes.length}`)
console.log(`Вне кампании (справочник/песочница): ${report.practiceLexemes.length}`)

if (report.errors.length > 0) {
  console.error(`\nОшибки (${report.errors.length}):`)

  for (const error of report.errors)
    console.error(`  • ${error}`)

  process.exit(1)
}

console.log('\nГрамматика согласована.')
