/* eslint-disable no-console */
import { auditGrammar } from './grammar-audit'

const report = auditGrammar()

console.log(`Формул: ${report.formulas}`)
console.log(`Лексем: ${report.lexemes}`)
console.log(`Словосочетаний: ${report.totals.collocations}`)
console.log(`Покупателей и заказов: ${report.totals.customers} (смысловых: ${report.totals.thematicOrders})`)
console.log(`Перепутанных амулетов: ${report.totals.scrambled}`)
console.log(`Практических предложений: ${report.totals.practiceSentences}`)
console.log(`Минимальное покрытие: заказы ${Math.min(...report.coverage.map(row => row.orders))}, амулеты ${Math.min(...report.coverage.map(row => row.scrambled))}, практика ${Math.min(...report.coverage.map(row => row.practice))}, примеры ${Math.min(...report.coverage.map(row => row.playableExamples))}`)
console.log(`Игровых примеров и уроков: ${report.lessons.length}`)
console.log(`Справочных примеров (вне трафарета): ${report.referenceExamples}`)
console.log(`Не прошли: ${report.lessons.filter(lesson => !lesson.valid || !lesson.freehand).length}`)
console.log(`Не разобрались без трафарета: ${report.lessons.filter(lesson => !lesson.freehand).length}`)
console.log(`В уроках и примерах: ${report.lessonLexemes.length}`)
console.log(`Вне уроков и примеров: ${report.practiceLexemes.length}`)

if (report.errors.length > 0) {
  console.error(`\nОшибки (${report.errors.length}):`)

  for (const error of report.errors)
    console.error(`  • ${error}`)

  process.exit(1)
}

console.log('\nГрамматика согласована.')
