'use client'

import { useState } from 'react'

interface Props {
  readonly imageUrl: string
  readonly fileName: string
  readonly labels: {
    readonly downloadSvg: string
    readonly downloadPng: string
    readonly pngFailed: string
  }
}

/** Twice the card's own size, so the PNG prints sharply. */
const PNG_SCALE = 2

/**
 * The PNG is drawn in the browser from the same SVG (ADR-0009): the server never needs an
 * image library, and the picture is identical. If the device cannot draw it, the SVG remains.
 */
export function CardDownloads({ imageUrl, fileName, labels }: Props) {
  const [failed, setFailed] = useState(false)

  async function downloadPng() {
    setFailed(false)
    try {
      const response = await fetch(imageUrl, { cache: 'no-store' })
      if (!response.ok) throw new Error(`card ${response.status}`)
      const svgUrl = URL.createObjectURL(await response.blob())
      try {
        const image = new Image()
        image.src = svgUrl
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth * PNG_SCALE
        canvas.height = image.naturalHeight * PNG_SCALE
        const context = canvas.getContext('2d')
        if (!context) throw new Error('no canvas')
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!png) throw new Error('no png')
        const pngUrl = URL.createObjectURL(png)
        const link = document.createElement('a')
        link.href = pngUrl
        link.download = `${fileName}.png`
        link.click()
        URL.revokeObjectURL(pngUrl)
      } finally {
        URL.revokeObjectURL(svgUrl)
      }
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="grid gap-3">
      <div className="actions">
        <a href={`${imageUrl}?download=1`} download={`${fileName}.svg`} className="btn btn-primary">
          {labels.downloadSvg}
        </a>
        <button type="button" onClick={downloadPng} className="btn btn-secondary">
          {labels.downloadPng}
        </button>
      </div>
      <div role="alert" className={failed ? 'feedback feedback-error' : undefined}>
        {failed ? labels.pngFailed : null}
      </div>
    </div>
  )
}
