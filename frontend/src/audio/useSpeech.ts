import { useState, useRef, useEffect, useCallback } from 'react'

export function useSpeech(onComplete?: () => void) {
  const completed = useRef(onComplete)
  completed.current = onComplete
  const [index, setIndex] = useState(-1)
  const [error, setError] = useState('')
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  const supported =
    typeof window.speechSynthesis?.speak === 'function' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  const stop = useCallback(() => {
    if (current.current) {
      current.current = null
      window.speechSynthesis.cancel()
    }
    setIndex(-1)
  }, [])
  useEffect(() => stop, [stop])
  const say = useCallback(
    (lines: string[]) => {
      stop()
      setError('')
      if (!supported) {
        setError('这台设备暂不支持英文朗读')
        return
      }
      function next(i: number) {
        if (i >= lines.length) {
          completed.current?.()
          current.current = null
          setIndex(-1)
          return
        }
        const utter = new SpeechSynthesisUtterance(lines[i])
        utter.lang = 'en-US'
        utter.rate = 0.85
        current.current = utter
        utter.onend = () => {
          if (current.current === utter) next(i + 1)
        }
        utter.onerror = () => {
          if (current.current === utter) {
            stop()
            setError('朗读失败，请检查设备的英语语音包')
          }
        }
        setIndex(i)
        window.speechSynthesis.speak(utter)
      }
      next(0)
    },
    [stop, supported],
  )
  return { say, stop, index, supported, error }
}
