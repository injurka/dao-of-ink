import background from '../assets/background.webp'

const urls = [background]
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
