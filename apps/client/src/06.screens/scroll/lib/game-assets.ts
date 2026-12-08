import boardFrame from '~/05.widgets/research-board/ui/assets/frame.webp'
import boardPaper from '~/05.widgets/research-board/ui/assets/parchment.webp'
import background from '../assets/background.png'

const urls = [background, boardFrame, boardPaper]
const images = new Map<string, HTMLImageElement>()

export async function preloadGameAssets(onProgress: (ratio: number) => void) {
  let loaded = 0
  onProgress(0)
  await Promise.all(urls.map(url => new Promise<void>((resolve) => {
    const image = new Image()
    const finish = () => {
      image.onload = null
      image.onerror = null
      loaded++
      onProgress(loaded / urls.length)
      resolve()
    }
    image.onload = () => void image.decode().catch(() => {}).then(finish)
    image.onerror = finish
    images.set(url, image)
    image.src = url
  })))
}
