/**
 * The picture on a page.
 *
 * A page whose picture is missing still shows a frame, so the reading column
 * keeps its shape; the frame says so in Chinese for the child.
 */

export interface PictureProps { url: string | null; alt: string }

export function Picture({ url, alt }: PictureProps) {
  if (url) {
    return <img className="picture" src={url} alt={alt} />
  }

  return (
    <div className="picture picture-placeholder" role="img" aria-label={alt}>
      暂无图片
    </div>
  )
}
