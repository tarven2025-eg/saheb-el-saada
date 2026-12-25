import { useState } from 'react';
import { Award } from 'lucide-react';
import { useBrand } from '@/lib/brand';
import { Alert, PageHeader, Tabs } from '@/components/ui';
import { PromotionCertSheet } from './PromotionCertificates';
import { FloorCertSheet } from './Certificate';

/** Managers see exactly what the staff certificates look like, filled with sample data. */
export default function CertPreview() {
  const brand = useBrand();
  const [tab, setTab] = useState<'promo' | 'level' | 'floor'>('promo');
  const now = new Date();
  const today = now.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' });
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const rn = brand.name, sample = { restaurantName: rn, ...(brand.own ? { brandBranch: 'x', logo: brand.logo, logoTone: brand.tone } : {}), employeeName: 'أحمد محمود (مثال)', employeeCode: 'SS-0000', date: iso, serial: 'PC-EXAMPLE' };
  return (
    <div className="space-y-5">
      <PageHeader title="شكل الشهادات" icon={<Award className="size-6" />} subtitle="معاينة بالظبط للشهادة اللي الموظف بياخدها — البيانات هنا مثال" />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'promo', label: 'شهادة ترقية وظيفة' }, { id: 'level', label: 'شهادة ترقية مستوى' }, { id: 'floor', label: 'شهادة «جاهز للصالة»' }]} />
      <Alert tone="info">
        {tab === 'floor'
          ? 'بتطلع للموظف الجديد لوحدها لما يخلص مسار أول 14 يوم ويعدّي تحدي الصالة اللي بيأكده المشرف.'
          : 'بتطلع لما تعتمد ترقية موظف. ليها رقم مسلسل وكود تحقق، وأي حد يقدر يتأكد منها من اللينك.'}
      </Alert>
      {tab === 'floor'
        ? <FloorCertSheet restaurantName={rn} name="أحمد محمود (مثال)" days={14} accuracy={92} strong={['خدمة الضيف', 'المنيو', 'السلامة الغذائية']} date={today} />
        : <PromotionCertSheet c={tab === 'promo'
          ? { ...sample, kind: 'position', fromAr: 'ويتر', toAr: 'كابتن' }
          : { ...sample, kind: 'level', fromAr: 'مبتدئ', toAr: 'مؤهل' }} />}
    </div>
  );
}
