import { useMediaQuery } from '@vueuse/core'

export function useViewportLayout() {
  const isCompact = useMediaQuery('(max-width: 1080px), (max-height: 540px)')
  const isShort = useMediaQuery('(max-height: 540px)')
  const isShortLandscape = useMediaQuery('(max-height: 540px) and (min-width: 560px)')
  const isNarrow = useMediaQuery('(max-width: 560px)')

  return {
    isCompact,
    isShort,
    isShortLandscape,
    isNarrow,
  }
}
