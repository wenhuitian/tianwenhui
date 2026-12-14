// Built-in photos for the homepage photo wall. Files live in public/photo-wall as two WebP sizes:
// -sm (560 px long edge) and -lg (1080 px). All are public domain: CC0 photos found through Openverse
// on Flickr, and paintings from The Met Open Access programme. Sources are kept here so credits stay with the files.
import type { Localized } from './i18n'

export type PhotoCategory = 'landscape' | 'animal' | 'painting' | 'seaside' | 'work'

export type DefaultPhoto = {
  id: string
  category: PhotoCategory
  title: Localized
  width: number
  height: number
  color: string
  focusX: number
  focusY: number
  credit: string
  source: string
  license: string
}

const FLICKR_CC0 = 'CC0 1.0'
const MET_CC0 = 'CC0 1.0 (The Met Open Access)'

export const DEFAULT_PHOTOS: DefaultPhoto[] = [
  {
    id: 'painting-45434',
    category: 'painting',
    title: { zh: '葛饰北斋《神奈川冲浪里》', en: 'Hokusai, The Great Wave off Kanagawa' },
    width: 1080,
    height: 726,
    color: '#c1c2b7',
    focusX: 40,
    focusY: 50,
    credit: 'Katsushika Hokusai, ca. 1830–32',
    source: 'https://www.metmuseum.org/art/collection/search/45434',
    license: MET_CC0
  },
  {
    id: 'landscape-2c5ca00b',
    category: 'landscape',
    title: { zh: '晨雾里的湖与山', en: 'Misty lake at sunrise' },
    width: 1023,
    height: 576,
    color: '#8d7a69',
    focusX: 50,
    focusY: 50,
    credit: 'WizGeneratorImages',
    source: 'https://www.flickr.com/photos/204859441@N03/55463487566',
    license: FLICKR_CC0
  },
  {
    id: 'seaside-424bcac8',
    category: 'seaside',
    title: { zh: '傍晚的海滩', en: 'Beach at dusk' },
    width: 1023,
    height: 638,
    color: '#8f7d8e',
    focusX: 50,
    focusY: 50,
    credit: 'romainguy',
    source: 'https://www.flickr.com/photos/24046097@N00/6753666737',
    license: FLICKR_CC0
  },
  {
    id: 'painting-436532',
    category: 'painting',
    title: { zh: '梵高《戴草帽的自画像》', en: 'Van Gogh, Self-Portrait with a Straw Hat' },
    width: 868,
    height: 1080,
    color: '#ae9164',
    focusX: 50,
    focusY: 35,
    credit: 'Vincent van Gogh, 1887',
    source: 'https://www.metmuseum.org/art/collection/search/436532',
    license: MET_CC0
  },
  {
    id: 'work-9d353c8f',
    category: 'work',
    title: { zh: '咖啡和笔记本', en: 'Coffee and a notebook' },
    width: 1024,
    height: 683,
    color: '#998772',
    focusX: 45,
    focusY: 50,
    credit: 'Wallboat',
    source: 'https://www.flickr.com/photos/151415985@N06/34954976072',
    license: FLICKR_CC0
  },
  {
    id: 'animal-d362a323',
    category: 'animal',
    title: { zh: '赤狐', en: 'Red fox' },
    width: 1024,
    height: 819,
    color: '#94816a',
    focusX: 55,
    focusY: 40,
    credit: 'toniedzwiedz',
    source: 'https://www.flickr.com/photos/132328696@N07/44561825982',
    license: FLICKR_CC0
  },
  {
    id: 'painting-436535',
    category: 'painting',
    title: { zh: '梵高《麦田与柏树》', en: 'Van Gogh, Wheat Field with Cypresses' },
    width: 1080,
    height: 848,
    color: '#767f6d',
    focusX: 60,
    focusY: 50,
    credit: 'Vincent van Gogh, 1889',
    source: 'https://www.metmuseum.org/art/collection/search/436535',
    license: MET_CC0
  },
  {
    id: 'seaside-612fa673',
    category: 'seaside',
    title: { zh: '岛上的灯塔', en: 'Island lighthouse' },
    width: 1024,
    height: 576,
    color: '#6c8099',
    focusX: 70,
    focusY: 55,
    credit: 'WISEBUYS21',
    source: 'https://www.flickr.com/photos/132271845@N05/48665646507',
    license: FLICKR_CC0
  },
  {
    id: 'work-6d4ba9ce',
    category: 'work',
    title: { zh: '摊开的桌面', en: 'The desk, from above' },
    width: 1024,
    height: 683,
    color: '#7d7169',
    focusX: 50,
    focusY: 50,
    credit: 'pixellaphoto',
    source: 'https://www.flickr.com/photos/137643065@N06/24030510540',
    license: FLICKR_CC0
  },
  {
    id: 'landscape-106f26fb',
    category: 'landscape',
    title: { zh: '山谷日落', en: 'Sunset over the valley' },
    width: 1024,
    height: 683,
    color: '#3c2e24',
    focusX: 50,
    focusY: 55,
    credit: 'pixellaphoto',
    source: 'https://www.flickr.com/photos/137643065@N06/24300500596',
    license: FLICKR_CC0
  },
  {
    id: 'animal-93eb97b0',
    category: 'animal',
    title: { zh: '一对牡丹鹦鹉', en: 'Peach-faced lovebirds' },
    width: 1024,
    height: 783,
    color: '#43341a',
    focusX: 50,
    focusY: 45,
    credit: 'Bernard Spragg',
    source: 'https://www.flickr.com/photos/88123769@N02/9122706701',
    license: FLICKR_CC0
  },
  {
    id: 'painting-39901',
    category: 'painting',
    title: { zh: '韩幹《照夜白图》', en: 'Han Gan, Night-Shining White' },
    width: 1080,
    height: 811,
    color: '#997a5c',
    focusX: 58,
    focusY: 55,
    credit: 'Han Gan, ca. 750',
    source: 'https://www.metmuseum.org/art/collection/search/39901',
    license: MET_CC0
  },
  {
    id: 'seaside-31cfeec9',
    category: 'seaside',
    title: { zh: '浪打礁石', en: 'Waves on the rocks' },
    width: 1024,
    height: 576,
    color: '#8a91a2',
    focusX: 50,
    focusY: 55,
    credit: 'Image Catalog',
    source: 'https://www.flickr.com/photos/132795455@N08/19232883358',
    license: FLICKR_CC0
  },
  {
    id: 'work-d60c5970',
    category: 'work',
    title: { zh: '工作台', en: 'Workstation' },
    width: 1023,
    height: 661,
    color: '#817a77',
    focusX: 50,
    focusY: 50,
    credit: 'tranmautritam',
    source: 'https://www.flickr.com/photos/80309306@N05/31200130124',
    license: FLICKR_CC0
  },
  {
    id: 'landscape-4a498143',
    category: 'landscape',
    title: { zh: '林间阳光', en: 'Sunlight through the trees' },
    width: 1024,
    height: 683,
    color: '#494338',
    focusX: 55,
    focusY: 45,
    credit: 'Image Catalog',
    source: 'https://www.flickr.com/photos/132795455@N08/18067106454',
    license: FLICKR_CC0
  },
  {
    id: 'painting-436528',
    category: 'painting',
    title: { zh: '梵高《鸢尾花》', en: 'Van Gogh, Irises' },
    width: 1080,
    height: 856,
    color: '#9ea9a6',
    focusX: 50,
    focusY: 40,
    credit: 'Vincent van Gogh, 1890',
    source: 'https://www.metmuseum.org/art/collection/search/436528',
    license: MET_CC0
  },
  {
    id: 'animal-9a99c7c4',
    category: 'animal',
    title: { zh: '草地上的狗', en: 'A dog in the grass' },
    width: 1024,
    height: 768,
    color: '#5e6a51',
    focusX: 45,
    focusY: 55,
    credit: 'roman.schurte',
    source: 'https://www.flickr.com/photos/131705628@N06/16120825474',
    license: FLICKR_CC0
  },
  {
    id: 'seaside-069ffcb1',
    category: 'seaside',
    title: { zh: '浪和沙', en: 'Waves on the sand' },
    width: 1024,
    height: 768,
    color: '#696c75',
    focusX: 50,
    focusY: 50,
    credit: 'Image Catalog',
    source: 'https://www.flickr.com/photos/132795455@N08/19368541060',
    license: FLICKR_CC0
  },
  {
    id: 'painting-437881',
    category: 'painting',
    title: { zh: '维米尔《持水壶的年轻女子》', en: 'Vermeer, Young Woman with a Water Pitcher' },
    width: 960,
    height: 1080,
    color: '#514e46',
    focusX: 45,
    focusY: 40,
    credit: 'Johannes Vermeer, ca. 1662',
    source: 'https://www.metmuseum.org/art/collection/search/437881',
    license: MET_CC0
  },
  {
    id: 'work-88ec9cd0',
    category: 'work',
    title: { zh: '键盘上的手', en: 'Hands on the keyboard' },
    width: 1024,
    height: 683,
    color: '#8f8b8d',
    focusX: 50,
    focusY: 55,
    credit: 'Image Catalog',
    source: 'https://www.flickr.com/photos/132795455@N08/21713977623',
    license: FLICKR_CC0
  },
  {
    id: 'landscape-b93373de',
    category: 'landscape',
    title: { zh: '秋林倒影', en: 'Autumn trees on still water' },
    width: 1024,
    height: 680,
    color: '#4b4027',
    focusX: 50,
    focusY: 50,
    credit: 'Image Catalog',
    source: 'https://www.flickr.com/photos/132795455@N08/22811142065',
    license: FLICKR_CC0
  },
  {
    id: 'animal-400c948a',
    category: 'animal',
    title: { zh: '玫瑰琵鹭', en: 'Roseate spoonbill' },
    width: 1024,
    height: 678,
    color: '#4b3a27',
    focusX: 40,
    focusY: 45,
    credit: 'Mathias Appel',
    source: 'https://www.flickr.com/photos/91501748@N07/26154953033',
    license: FLICKR_CC0
  }
]

export function defaultPhotoSrc(id: string, size: 'sm' | 'lg') {
  return `/photo-wall/${id}-${size}.webp`
}
