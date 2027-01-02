import sys,json,re
sys.path.insert(0,'/home/user/az')
from ext import G,P,rows
from docx import Document
from docx.shared import Pt,Inches,RGBColor
from docx.enum.section import WD_ORIENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
AZ=json.load(open('/home/user/az/az.json'));IDS=json.load(open('/home/user/az/ids.json'))
NAMES=[('The prayer (Sunni)','Namaz (sünni)','Namaz (Sünni)'),('Wudu (Sunni)','Dəstəmaz (sünni)','Abdest (Sünni)'),('Travel prayer (Sunni)','Səfərdə namaz (sünni)','Yolculukta namaz (Sünni)'),('High latitudes (Sunni)','Yüksək enliklər (sünni)','Yüksek enlemler (Sünni)'),
('The prayer (Shia)','Namaz (şiə)','Namaz (Şii)'),('Wudu (Shia)','Dəstəmaz (şiə)','Abdest (Şii)'),('Travel prayer (Shia)','Səfərdə namaz (şiə)','Yolculukta namaz (Şii)'),('High latitudes (Shia)','Yüksək enliklər (şiə)','Yüksek enlemler (Şii)')]
d=Document();s=d.sections[0]
s.orientation=WD_ORIENT.LANDSCAPE;s.page_width,s.page_height=Inches(11),Inches(8.5)
s.left_margin=s.right_margin=Inches(.6);s.top_margin=s.bottom_margin=Inches(.6)
def font(st,size,color=None):
    f=d.styles[st].font;f.name='Calibri';f.size=Pt(size)
    rf=d.styles[st].element.get_or_add_rPr().get_or_add_rFonts()
    for a in list(rf.attrib):
        if 'Theme' in a: del rf.attrib[a]
    for a in('ascii','hAnsi','cs','eastAsia'): rf.set(qn('w:'+a),'Calibri')
    if color:f.color.rgb=RGBColor.from_string(color)
font('Normal',11);font('Title',24,'1F3B57');font('Heading 1',17,'1F3B57');font('Heading 2',13,'1F3B57')
d.styles['Normal'].paragraph_format.space_after=Pt(6)
W=[.4,2.35,2.45,2.1,2.5]
def shade(c,h):
    e=OxmlElement('w:shd');e.set(qn('w:val'),'clear');e.set(qn('w:color'),'auto');e.set(qn('w:fill'),h);c._tc.get_or_add_tcPr().append(e)
LANG=['','en-US','az-Latn-AZ','tr-TR','en-US']
def put(c,t,i,bold=False,color=None):
    p=c.paragraphs[0];p.paragraph_format.space_after=Pt(2);r=p.add_run(t or '');r.bold=bold
    r.font.size=Pt(9 if i==0 else 10)
    if color:r.font.color.rgb=RGBColor.from_string(color)
    if LANG[i]:
        l=OxmlElement('w:lang');l.set(qn('w:val'),LANG[i]);r._r.get_or_add_rPr().append(l)
def arabic(c,t):
    p=c.add_paragraph();p.paragraph_format.space_after=Pt(2);pp=p._p.get_or_add_pPr();b=OxmlElement('w:bidi');pp.insert(0,b)
    r=p.add_run(t);rp=r._r.get_or_add_rPr();r.font.name='Arial'
    rp.rFonts.set(qn('w:cs'),'Arial')
    z=OxmlElement('w:szCs');z.set(qn('w:val'),'24');rp.append(z);rp.append(OxmlElement('w:rtl'))
def table():
    t=d.add_table(rows=1,cols=5);t.style='Table Grid';t.autofit=False
    for i,x in enumerate(['№','English','Azərbaycanca','Türkçe','Our question']):
        t.columns[i].width=Inches(W[i]);c=t.rows[0].cells[i];c.width=Inches(W[i]);put(c,x,i,True);shade(c,'D9E4EE')
    h=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(h);return t

r={n:a for a,n in IDS.items()};TR=json.load(open('/home/user/az/tr.json'))
n=0
def row(t,e,a,k,q):
    global n
    n+=1;x=t.add_row();c=OxmlElement('w:cantSplit');x._tr.get_or_add_trPr().append(c)
    for i,v in enumerate([str(n),e,a,k,q]):
        x.cells[i].width=Inches(W[i]);put(x.cells[i],v,i,i==2 and WORDS,'666666' if i==0 else None)
d.add_heading('Urooj in Azerbaijani: 22 small questions',1)
d.add_paragraph('Thank you for helping! These are the places where we are least sure of our Azerbaijani. For each one, write OK or your better wording in the last column. A few words are enough, and you can skip any you like.')
d.add_heading('Words we use again and again',2)
WORDS=True;t=table()
for x in [
('a valid prayer, valid wudu','etibarlı (Sunni guides)\ndüzgün (Shia guides)','geçerli','Would “səhih” be better in both?'),
('the regular sunnah prayers (before and after the daily prayers)','müntəzəm sünnə namazları','düzenli sünnet namazları','Or “ratibə sünnələr”? Would people understand that?'),
('voluntary prayer','könüllü namaz','nafile namaz','Or “nafilə namaz”?'),
('the Fajr prayer','Sübh','Sabah','Do Sunnis in Azerbaijan say “Sübh” too, or “Fəcr”?'),
('khuffs, leather socks','xuf; dəri corablar (məstlər)','mest','Which word do people know: “xuf” or “məst”?'),
('doing the steps without long pauses','fasiləsizlik','ara vermeden','Is this clear for wudu and prayer?'),
('urine, stool or wind (things that break wudu)','sidik, nəcis və ya yel','idrar, dışkı veya yel','Is this polite enough? Would you write it differently?'),
('breathable nail polish','“nəfəs alan” dırnaq lakı','nefes alan oje','Or “hava keçirən”?'),
('high latitudes (the far north, where summer nights are very short)','yüksək enliklər','yüksek enlemler','Would an ordinary reader understand this?'),
('as an obligatory precaution (Shia guides)','vacib ehtiyata görə','vacip ihtiyat gereği','Or “ehtiyat-vacibə əsasən”?'),
('an optional obligation: one may pray Jumuʿah or Dhuhr (Shia guides)','təxyiri (seçimli) vacib','tahyîrî (seçimli) vacip','Is this clear?'),
('with the intention of rajaʾ, in the hope that Allah wants it (Shia guides)','rəca niyyəti ilə','recâ niyetiyle','Do people say this?'),
('the intention of qurba mutlaqa: seeking nearness to Allah without saying on time or made up (Shia guides)','“mütləq qürbət” niyyəti','kurbet-i mutlaka niyeti','Is this the usual term?'),
('the town that counts as your home (Shia travel rules)','vətən','vatan','Is it clear that this means a town, not a country?'),
('verses of the Quran','our own wording, after the English','','Is there a published Azerbaijani translation you trust?'),
]: row(t,x[0],x[1],{'düzenli sünnet namazları':'düzenli sünnet namazları'}.get(x[2],x[2]),x[3])
d.add_heading('Sentences that may sound heavy',2)
WORDS=False;t=table()
for k,q in [(35,'Does the part about making the number odd read naturally?'),(47,'Is “hərəkətsiz” right for being still and calm in each position?'),(163,'Does this sound like a real dua in Azerbaijani?'),(245,'This means sitting so firmly that no wind can pass. Is it clear?'),(279,'Can you follow which layer is wiped?'),(569,'Is this clear? It is about places where the night is too short for Isha.'),(930,'Shia guide. Is the point where shortening starts clear?')]:
    a=r[k];T=[a,AZ[a],TR.get(a) or '']
    if k==930: T=[x[:x.index(e)+len(e)] for x,e in zip(T,['similar devices.','müəyyən edilir.','görmediği noktadır.' if 'görmediği noktadır.' in T[2] else '.'])]
    row(t,*T,q)
d.add_paragraph('').paragraph_format.space_after=Pt(0)
d.add_paragraph('That’s all. JazakAllahu khayran!')
d.core_properties.author='Maaz Ahmad Shaikh';d.core_properties.title='Urooj in Azerbaijani: 22 small questions'
z=d.settings.element.find(qn('w:zoom'))
if z is not None: z.set(qn('w:percent'),'100')
d.save(sys.argv[1]);print('questions',n)
