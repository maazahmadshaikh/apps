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
W=[.45,3.1,3.1,3.1]
def shade(c,h):
    e=OxmlElement('w:shd');e.set(qn('w:val'),'clear');e.set(qn('w:color'),'auto');e.set(qn('w:fill'),h);c._tc.get_or_add_tcPr().append(e)
LANG=['','en-US','az-Latn-AZ','tr-TR']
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
    t=d.add_table(rows=1,cols=4);t.style='Table Grid';t.autofit=False
    for i,x in enumerate(['№','English','Azərbaycanca','Türkçe']):
        t.columns[i].width=Inches(W[i]);c=t.rows[0].cells[i];c.width=Inches(W[i]);put(c,x,i,True);shade(c,'D9E4EE')
    h=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(h);return t
def line(t,n,e,a,k,bold=False,ar=None):
    r=t.add_row();x=OxmlElement('w:cantSplit');r._tr.get_or_add_trPr().append(x)
    for i,v in enumerate([str(n),e,a,k]):
        c=r.cells[i];c.width=Inches(W[i]);put(c,v,i,bold and i>0,'666666' if i==0 else None)
        if bold: shade(c,'F2F5F8')
    if ar: arabic(r.cells[1],ar)
d.add_heading('Urooj: all the guides in Azerbaijani (optional)',0)
def para(t):
    d.add_paragraph(t)
def bullets(L):
    for x in L: d.add_paragraph(x,style='List Bullet').paragraph_format.space_after=Pt(2)
para('This file is optional. It holds all eight guides, only in case you are curious or want to see a word in its place. What we really need is the short list in the other file.')
para('If you do read a page and something sounds wrong, change it in the Azerbaijani column. The Turkish on the right is only there to compare.')
d.add_heading('The guides',2)
for i,n in enumerate(NAMES,1):
    p=d.add_paragraph(f'{i}. {n[0]} · {n[1]}');p.paragraph_format.space_after=Pt(1)
seen=set();notr=[];cnt=0
def get(o,p):
    for k in p:o=o[k]
    return o
for gi,g in enumerate(G):
    e=json.load(open(P+g+'.en.json'));d.add_page_break()
    d.add_heading(f'{gi+1}. {NAMES[gi][0]} · {NAMES[gi][1]}',1)
    t=table();pend=None
    for p,a,b in rows(g):
        if not a: continue
        if p[0]=='sections' and len(p)==3 and p[2]=='title':
            d.add_heading(f'{a} · {AZ[a]}',2);t=table()
        item=p[-1]=='title'
        if a in seen and not item: continue
        if not b: notr.append((g,p))
        par=get(e,p[:-1]);ar=par.get('arabic') if p[-1]=='meaning' and isinstance(par,dict) else None
        line(t,IDS[a],a,AZ[a],b,item,ar if isinstance(ar,str) else None);seen.add(a);cnt+=1
print('rows',cnt,'unique',len(seen),'missing in doc',[n for x,n in IDS.items() if x not in seen],'no Turkish',notr[:20],len(notr))
# page numbers
fp=s.footer.paragraphs[0];fp.alignment=1
for k,v in(('begin',None),(None,'PAGE'),('end',None)):
    r=fp.add_run()
    if k: x=OxmlElement('w:fldChar');x.set(qn('w:fldCharType'),k)
    else: x=OxmlElement('w:instrText');x.text=v
    r._r.append(x)
d.core_properties.author='Maaz Ahmad Shaikh';d.core_properties.title='Urooj: all the guides in Azerbaijani (optional)'
z=d.settings.element.find(qn('w:zoom'))
if z is not None: z.set(qn('w:percent'),'100')
d.save(sys.argv[1])
