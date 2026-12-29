# Fabrique www/js/climat.js à partir des relevés quotidiens publics de la NOAA (GHCN-Daily).
# Usage : python3 tools/climat.py dossier_temporaire
import csv,sys,os,collections,urllib.request
N={'FR000007510':('bordeaux','Bordeaux'),'FR000007190':('alsace','Strasbourg'),'FRE00104072':('bourgogne','Dijon'),'FR069029001':('beaujolais','Lyon'),'FRE00104907':('rhone','Montélimar'),'FR000007650':('provence','Marseille'),'FR000007747':('roussillon','Perpignan'),'FRE00106207':('languedoc','Montpellier'),'FRE00106190':('loire','Tours'),'FRM00007222':('nantes','Nantes'),'FRE00106209':('corse','Ajaccio'),'FR000007630':('sudouest','Toulouse'),'FRE00171619':('champagne','Troyes'),'FRM00007149':('paris','Paris (Orly)'),'FRE00104092':('auvergne','Clermont-Ferrand')}
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../www/js/climat.js'); head=open(out).read().split('export const STATIONS')[0]; L=[]
for s,(k,n) in N.items():
    f=os.path.join(sys.argv[1],s+'.csv')
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/{s}.csv',f)
    D=collections.defaultdict(dict)
    for r in csv.reader(open(f)):
        if r[2] in ('TMAX','TMIN','PRCP') and not r[5]: D[r[1]][r[2]]=int(r[3])/10  # colonne 5 : mesure jugée douteuse
    M=collections.defaultdict(lambda:[[],0,0,0,0])
    for d,v in D.items():
        m=M[(int(d[:4]),int(d[4:6]))]
        if 'TMAX' in v and 'TMIN' in v: m[0].append((v['TMAX']+v['TMIN'])/2); m[3]+=v['TMAX']>=30; m[4]+=v['TMIN']<0
        if 'PRCP' in v: m[1]+=v['PRCP']; m[2]+=1
    ys=[]
    for y in range(1945,2027):
        row=[M[(y,q)] for q in range(4,10)]
        if any(len(m[0])<25 or m[2]<26 for m in row): ys.append(''); continue
        ys.append(','.join([str(round(round(sum(m[0])/len(m[0]),1)*10)) for m in row]+[str(round(m[1])) for m in row]+[str(sum(m[3] for m in row)),str(row[0][4]+row[1][4])]))
    L.append(f"  {k}: ['{n}', '{';'.join(ys)}'],")
open(out,'w').write(head+'export const STATIONS = {\n'+'\n'.join(L)+'\n};\n')
