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

import os,re,glob
LIM=float(os.environ.get('LIM','5600'))
OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
for f in glob.glob(OUT+'/*.docx'): os.remove(f)
SHORT=['Prayer (Sunni)','Wudu (Sunni)','Travel (Sunni)','Far north (Sunni)','Prayer (Shia)','Wudu (Shia)','Travel (Shia)','Far north (Shia)']
QURAN={210,400,813,904,990}
def get(o,p):
    for k in p:o=o[k]
    return o
seen=set();total=0;plan=[]
for gi,g in enumerate(G):
    e=json.load(open(P+g+'.en.json'));secs=[[]]
    for p,a,b in rows(g):
        if not a: continue
        if p[0]=='sections' and len(p)==3 and p[2]=='title': secs.append([('S',a,b,None)])
        item=p[-1]=='title'
        if a in seen and not item: continue
        par=get(e,p[:-1]);ar=par.get('arabic') if p[-1]=='meaning' and isinstance(par,dict) else None
        secs[-1].append(('T' if item else 'R',a,b,ar if isinstance(ar,str) else None));seen.add(a)
    w=lambda S:sum(len(x[1])+70 for x in S if x[0]!='S')
    # a section whose every text was already in an earlier guide is left out
    secs=[S for S in secs if any(x[0]=='R' for x in S) or (S and S[0][0]!='S')]
    parts=[];cur=[]
    for S in secs:
        chunks=[S]
        if w(S)>LIM*1.35:   # long section: cut before a title row
            n=round(w(S)/LIM) or 1;goal=w(S)/n;chunks=[[]]
            for x in S:
                if x[0]=='T' and w(chunks[-1])>=goal*.93 and len(chunks)<n: chunks.append([('S',S[0][1],S[0][2],None)])
                chunks[-1].append(x)
        for c in chunks:
            if cur and w(cur)+w(c)>LIM*1.25: parts.append(cur);cur=[]
            cur=cur+c
    if cur: parts.append(cur)
    plan.append(parts)
for gi,parts in enumerate(plan):
    for pi,part in enumerate(parts,1):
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


        n0=f'{SHORT[gi]}, part {pi} of {len(parts)}' if len(parts)>1 else SHORT[gi]
        d.add_heading(f'{NAMES[gi][0]} · {NAMES[gi][1]}'+(f' · {pi}/{len(parts)}' if len(parts)>1 else ''),1)
        para=lambda t:d.add_paragraph(t)
        para('Thank you for helping with Urooj! This is one small part of its guides. The Azerbaijani in the middle is a first draft; the Turkish on the right is only there to compare.')
        para('Please change whatever sounds wrong or unnatural, straight in the Azerbaijani column. If a religious ruling or term looks off, a short note is enough. There is no rush, and you can stop anywhere.')
        if any(IDS[x[1]] in QURAN for x in part): para('Verses of the Quran here follow the English wording. If you know a published Azerbaijani translation you would rather see, please name it.')
        t=None;n=0;last=None
        for k,a,b,ar in part:
            if k=='S': d.add_heading(f'{a} · {AZ[a]}',2);t=table();last=a;continue
            if k=='T' and a==last: last=None;continue
            if t is None: t=table()
            n+=1;total+=1;line(t,n,a,AZ[a],b,k=='T',ar)
        fp=s.footer.paragraphs[0];fp.alignment=1
        for k,v in(('begin',None),(None,'PAGE'),('end',None)):
            r=fp.add_run()
            if k: x=OxmlElement('w:fldChar');x.set(qn('w:fldCharType'),k)
            else: x=OxmlElement('w:instrText');x.text=v
            r._r.append(x)
        d.core_properties.author='Maaz Ahmad Shaikh';d.core_properties.title='Urooj: '+n0
        z=d.settings.element.find(qn('w:zoom'))
        if z is not None: z.set(qn('w:percent'),'100')
        d.save(f'{OUT}/{gi+1}.{pi} {n0}.docx')
print('rows',total,'unique',len(seen),'of',len(IDS),'missing',[n for x,n in IDS.items() if x not in seen])
