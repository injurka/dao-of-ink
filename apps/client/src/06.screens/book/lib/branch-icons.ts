const branchIcons: Record<string, string> = {
  mountain_sun: 'i-mdi-terrain',
  person: 'i-mdi-account-outline',
  bamboo_leaf: 'i-mdi-sprout-outline',
  roof: 'i-mdi-temple-buddhist-outline',
  yin_yang: 'i-mdi-yin-yang',
}
const fallbackIcon = 'i-mdi-book-open-variant'

export const branchIconClasses = [...Object.values(branchIcons), fallbackIcon]

/** Класс иконки по ключу `icon` из radical-group.json. */
export function getBranchIconClass(icon: string): string {
  return branchIcons[icon] ?? fallbackIcon
}
