export type CategoryGroupId =
  | 'tech'
  | 'fashion'
  | 'watches'
  | 'beauty'
  | 'home'
  | 'sports-auto'
  | 'other';

export interface CategoryGroupDef {
  id: CategoryGroupId;
  labelTh: string;
  slugs: readonly string[];
}

export const CATEGORY_GROUPS: readonly CategoryGroupDef[] = [
  {
    id: 'tech',
    labelTh: 'ไอที & แก็ดเจ็ต',
    slugs: ['smartphones', 'laptops', 'tablets', 'mobile-accessories'],
  },
  {
    id: 'fashion',
    labelTh: 'แฟชั่น & กระเป๋า',
    slugs: [
      'mens-shoes',
      'womens-bags',
      'womens-shoes',
      'mens-shirts',
      'womens-dresses',
      'tops',
    ],
  },
  {
    id: 'watches',
    labelTh: 'นาฬิกา & เครื่องประดับ',
    slugs: ['mens-watches', 'womens-watches', 'womens-jewellery', 'sunglasses'],
  },
  {
    id: 'beauty',
    labelTh: 'ความงาม & น้ำหอม',
    slugs: ['fragrances', 'beauty', 'skin-care'],
  },
  {
    id: 'home',
    labelTh: 'บ้าน ครัว & ของใช้',
    slugs: ['furniture', 'home-decoration', 'kitchen-accessories', 'groceries'],
  },
  {
    id: 'sports-auto',
    labelTh: 'กีฬา & ยานยนต์',
    slugs: ['sports-accessories', 'motorcycle', 'vehicle'],
  },
] as const;

export const CATEGORY_THAI_LABELS: Readonly<Record<string, string>> = {
  smartphones: 'สมาร์ทโฟน',
  laptops: 'โน้ตบุ๊ก',
  tablets: 'แท็บเล็ต',
  'mobile-accessories': 'อุปกรณ์เสริมมือถือ',
  'mens-watches': 'นาฬิกาผู้ชาย',
  'womens-watches': 'นาฬิกาผู้หญิง',
  'womens-jewellery': 'เครื่องประดับ',
  sunglasses: 'แว่นกันแดด',
  'mens-shoes': 'รองเท้าผู้ชาย',
  'womens-shoes': 'รองเท้าผู้หญิง',
  'womens-bags': 'กระเป๋าผู้หญิง',
  'mens-shirts': 'เสื้อเชิ้ตผู้ชาย',
  'womens-dresses': 'เดรสผู้หญิง',
  tops: 'เสื้อแฟชั่น',
  fragrances: 'น้ำหอม',
  beauty: 'เครื่องสำอาง',
  'skin-care': 'สกินแคร์',
  furniture: 'เฟอร์นิเจอร์',
  'home-decoration': 'ของแต่งบ้าน',
  'kitchen-accessories': 'อุปกรณ์ครัว',
  groceries: 'อาหารและของชำ',
  'sports-accessories': 'อุปกรณ์กีฬา',
  motorcycle: 'มอเตอร์ไซค์',
  vehicle: 'รถยนต์',
};

export function getCategoryThaiLabel(slug: string, fallbackName: string): string {
  return CATEGORY_THAI_LABELS[slug] ?? fallbackName;
}
