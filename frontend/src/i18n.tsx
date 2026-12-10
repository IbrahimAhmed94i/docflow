import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'ar'

const dict = {
  en: {
    'login.title': 'Welcome back',
    'login.sub': 'Sign in to follow your documents.',
    'login.email': 'Email',
    'login.password': 'Password',
    'login.submit': 'Sign in',
    'login.wrong': 'Wrong email or password.',
    'login.failed': 'Could not reach the server. Try again.',
    'lang.other': 'عربي',
  },
  ar: {
    'login.title': 'أهلًا بعودتك',
    'login.sub': 'سجّل الدخول لمتابعة مستنداتك.',
    'login.email': 'البريد الإلكتروني',
    'login.password': 'كلمة السر',
    'login.submit': 'تسجيل الدخول',
    'login.wrong': 'البريد أو كلمة السر غير صحيحة.',
    'login.failed': 'تعذّر الاتصال بالسيرفر. حاول مرة أخرى.',
    'lang.other': 'EN',
  },
} as const

export type Key = keyof (typeof dict)['en']

type I18n = { lang: Lang; toggle: () => void; t: (key: Key) => string }

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(
    () => (localStorage.getItem('docflow.lang') as Lang | null) ?? 'en',
  )

  // The whole page flips direction and font with the language.
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    localStorage.setItem('docflow.lang', lang)
  }, [lang])

  const value: I18n = {
    lang,
    toggle: () => setLang((l) => (l === 'en' ? 'ar' : 'en')),
    t: (key) => dict[lang][key],
  }
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
