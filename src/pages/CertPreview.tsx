import { useState } from 'react';
import { Award } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Alert, PageHeader, Tabs } from '@/components/ui';
import { PromotionCertSheet } from './PromotionCertificates';
import { FloorCertSheet } from './Certificate';

/** Managers see exactly what the staff certificates look like, filled with sample data. */
export default function CertPreview() {
  const { restaurant } = useAuth();
  const [tab, setTab] = useState<'promo' | 'level' | 'floor'>('promo');
  const now = new Date();
  const today = now.toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' });
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const rn = restaurant?.name ?? '';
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
          ? { restaurantName: rn, employeeName: 'أحمد محمود (مثال)', employeeCode: 'SS-0000', kind: 'position', fromAr: 'ويتر', toAr: 'كابتن', date: iso, serial: 'PC-EXAMPLE' }
          : { restaurantName: rn, employeeName: 'أحمد محمود (مثال)', employeeCode: 'SS-0000', kind: 'level', fromAr: 'مبتدئ', toAr: 'مؤهل', date: iso, serial: 'PC-EXAMPLE' }} />}
    </div>
  );
}
