// Perspective ray tracer for the opening. Distances in km, terrain in metres.
// Build with c++ -O3 -std=c++17 scripts/film/descent.cpp -lz -o art/opening/descent
// Run in art/opening after geography.py. Pass --preview or --portrait as needed.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <string>
#include <thread>
#include <vector>
#include <zlib.h>

namespace {
using namespace std;
using byte_t=unsigned char;
constexpr double rad=M_PI/180, R=6371;
struct V {
    double x,y,z;
    V operator+(V b) const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(double k) const{return {x*k,y*k,z*k};}
    double dot(V b) const{return x*b.x+y*b.y+z*b.z;}
    V unit() const{return *this*(1/sqrt(dot(*this)));}
};
template<class T>T mix(T a,T b,double f){return a+(b-a)*f;}
double soft(double a,double b,double x){
    double k=clamp((x-a)/(b-a),0.,1.);
    return k*k*(3-2*k);
}
double sq(double x){return x*x;}
double frac(double x){return x-floor(x);}
double hash(unsigned x,unsigned y){
    unsigned h=x*0x85ebca6bu+y*0x9e3779b9u;
    h=(h^(h>>16))*0x7feb352du;
    h=(h^(h>>15))*0x846ca68bu;
    return (h^(h>>16))*(1./4294967296.);
}
double noise(double x,double y){
    int a=floor(x),b=floor(y);
    double u=soft(0,1,x-a),v=soft(0,1,y-b);
    return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
double cloud(double x,double y){
    double v=0,amp=.48;
    for(int j=0;j<7;j++){
        v+=amp*noise(x,y);
        double u=x*1.64-y*1.26;
        y=1.26*x+1.64*y+9;
        x=u+27; amp*=.525;
    }
    return v;
}
template<typename T>vector<T> load(const char* path,int count){
    vector<T> data(count);
    if(!ifstream(path,ios::binary).read((char*)data.data(),count*sizeof(T)))
        throw runtime_error(string("Missing terrain field ")+path);
    return data;
}
const auto earth=load<byte_t>("topography.rgb",10800*5400*3);
const auto land=load<byte_t>("land.bin",10800*5400);
const auto coast=load<byte_t>("bay.bin",8000*6000);
const auto roads=load<byte_t>("routes.bin",7200*7200);
const auto dem=load<short>("elevation.bin",7200*7200);
template<class T>double sample(const vector<T>& data,int width,double x,double y,int stride=1,int channel=0){
    x=clamp(x,0.,width-2.);
    y=clamp(y,0.,double(data.size()/(width*stride))-2.);
    int a=int(x),b=int(y),i=(a+b*width)*stride+channel,j=i+width*stride;
    return mix(mix(double(data[i]),double(data[i+stride]),x-a),
               mix(double(data[j]),double(data[j+stride]),x-a),y-b);
}
// The final descent follows the west side of the bay. The grid is an
// impression of the cities on the valley floor, not street navigation data.
double metro(double lon,double lat,double altitude){
    double t=0;
    constexpr double centers[][4]={{-122.43,37.76,.065,.11},{-122.36,37.63,.095,.1},
        {-122.25,37.53,.11,.086},{-122.15,37.45,.11,.08},{-122.04,37.38,.14,.09},
        {-121.88,37.31,.16,.136},{-121.95,37.53,.078,.15},{-122.09,37.65,.1,.1},
        {-122.23,37.78,.112,.11},{-122.30,37.94,.086,.114}};
    for(auto& p:centers){
        double d=sq((lon-p[0])/p[2])+sq((lat-p[1])/p[3]);
        t=max(t,soft(1.55,.25,d));
    }
    return t*soft(195,25,altitude);
}
V ground(double lon,double lat,double dist){
    double x=clamp((lon+180)*30.,0.,10798.), y=clamp((90-lat)*30.,0.,5398.);
    double solid=sample(land,10800,x,y)/255.;
    double local=soft(1320,520,dist)*soft(0,.55,min({lon+126,-118-lon,lat-35,41-lat}));
    if(local>0)solid=mix(solid,sample(coast,8000,(lon+126)*1000,(41-lat)*1000)/255.,local);
    double wave=noise(lon*1.5,lat*1.4);
    V ocean=mix(V{8,45,91},V{15,154,172},soft(1350,70,dist)*(.56+.25*wave));
    ocean=ocean*(.92+.13*noise(lon*.2,lat*.26)+.038*wave);
    // Fade local relief outward from the bay, following irregular contours
    // so the rectangular boundary of the elevation tiles never appears.
    double radius=hypot(lon+122.12,(lat-37.77)*1.10);
    double detail=soft(.84,.44,radius+.08*noise(4*lon,4*lat))
                 *soft(710,245,dist)*local;
    double route=0,a=clamp((lon+123)*3600,13.,7186.),b=clamp((39-lat)*3600,13.,7186.);
    if(detail>0){
        double k=clamp(dist/90.,.5,4.);
        route=(sample(roads,7200,a,b)*2+sample(roads,7200,a-k,b)+sample(roads,7200,a+k,b)
              +sample(roads,7200,a,b-k)+sample(roads,7200,a,b+k))/(6*255.);
        route*=soft(550,170,dist)*detail;
        ocean=mix(ocean,V{255,222,158},route);
        ocean=ocean*(1+detail*(.16*noise(lon*14,lat*22)-.06));
    }
    if(solid<.001)return ocean;
    V base={sample(earth,10800,x,y,3),sample(earth,10800,x,y,3,1),sample(earth,10800,x,y,3,2)};
    base={max(2.,(base.x-103)*1.23+58),max(4.,(base.y-103)*1.23+71),max(4.,(base.z-112)*1.12+44)};
    if(detail>0){
        double z=sample(dem,7200,a,b);
        double s=clamp(dist*.042,1.25,12.);
        double slope=(sample(dem,7200,a+s,b)-sample(dem,7200,a-s,b))*.0038/s
                    +(sample(dem,7200,a,b+s)-sample(dem,7200,a,b-s))*.0028/s;
        V terrain=mix(V{178,184,111},V{67,128,74},soft(30,355,z));
        terrain=mix(terrain,V{178,148,90},soft(475,930,z));
        double city=metro(lon,lat,z);
        double X=(lon+122.147)*88,Y=(lat-37.441)*111;
        double u=.84*X-.54*Y,v=.54*X+.84*Y;
        double px=u+noise(u*.21,v*.23)*.5,py=v+noise(u*.3,v*.23)*.44;
        double street=min(abs(frac(px*3)-.5),abs(frac(py*3)-.5));
        double glow=soft(.095,.01,street)*soft(136,37,dist);
        V blocks=mix(V{134,135,111},V{235,203,158},.5*noise(u,v)+.5*noise(u*5,v*5)+glow*.53);
        terrain=mix(terrain,blocks,city);
        terrain=terrain*clamp(1+slope*1.72+(.5-wave)*.15,.49,1.25);
        base=mix(base,terrain,detail);
        base=mix(base,V{255,231,165},route);
    }
    return mix(ocean,base,solid);
}

// Monotone cubic interpolation of log distance keeps the apparent motion
// continuous across planetary, regional and street scales.
double altitude(double t){
    constexpr double key[][3]={{0,17500,-.09},{1,13200,-.54},{2,4650,-1.61},
        {3,695,-1.98},{3.92,171,-.67},{4.57,125,-.52},{5.22,59,-1.98},{6.5,.95,-3.7}};
    for(int i=0;i<7;i++)if(t<=key[i+1][0]){
        auto a=key[i],b=key[i+1];double d=b[0]-a[0],u=(t-a[0])/d;
        return exp(mix(log(a[1]),log(b[1]),soft(0,1,u))+d*u*(1-u)*((1-u)*a[2]-u*b[2]));
    }
    return 1;
}
struct Camera {
    V normal,east,north,light;
    double height,time,focal,tilt;
    Camera(double t,int w,int h):height(altitude(t)),time(t){
        double wide=soft(3.55,-.45,t),bay=soft(5.46,3.35,t);
        double a=rad*(-122.147-.227*bay+16.1*wide),b=rad*(37.441+.246*bay-14*wide);
        normal={cos(b)*cos(a),cos(b)*sin(a),sin(b)};
        east={-sin(a),cos(a),0};
        north={-sin(b)*cos(a),-sin(b)*sin(a),cos(b)};
        light=V{-.96,.02,.55}.unit();
        tilt=-.21*wide+.11*soft(4.2,6,t);
        focal=min(w,h)/.648;
    }
    V ray(double u,double v,double &alpha,bool bank=true) const{
        double x=(u*cos(tilt)-v*sin(tilt))/focal,y=(v*cos(tilt)+u*sin(tilt))/focal;
        V dir=(east*x+north*y-normal).unit();
        double d=height+R,along=-normal.dot(dir)*d;
        double impact=sqrt(max(0.,d*d-along*along));
        alpha=1;
        if(bank && time>5.12){
            // A cloud bank masks the scale change to the miniature city.
            double zoom=exp(-(time-5.69)*1.92);
            double f=cloud(8+x*zoom*7,23+y*zoom*8);
            double coverage=soft(5.12,5.98,time)*soft(6.5,6.01,time);
            alpha=soft(0,1,coverage*1.68+f-1.07);
            V fog=mix(V{136,177,200},V{255,250,224},soft(.12,.84,f+y*.17));
            if(time>=6||alpha>=1)return fog;
            double veil=alpha; alpha=1;
            return mix(ray(u,v,alpha,false),fog,veil);
        }
        if(impact>=R){
            double edge=(impact-R)/R;
            double stars=hash(int(u),int(v));
            double st=stars>.9986?(.25+.75*hash(int(v),int(u)))*180:0;
            return V{3,9,25}+V{.67,.8,1}*st+V{28,86,136}*exp(-edge*18)
                +V{125,167,201}*exp(-edge*150);
        }
        double near=along-sqrt(max(0.,R*R-impact*impact));
        V n=(normal*d+dir*near)*(1./R);
        double lon=atan2(n.y,n.x)/rad,lat=asin(n.z)/rad;
        double sun=clamp(n.dot(light),0.,1.),face=clamp(-n.dot(dir),0.,1.);
        V col=ground(lon,lat,height);
        // A second, higher shell carries swept cloud bands and their shadows.
        if(time<3.92){
            double shell=along-sqrt(sq(R+11)-sq(impact));
            V hit=normal*d+dir*shell;
            double a=atan2(hit.y,hit.x)/rad,b=asin(hit.z/(R+11))/rad;
            double bend=noise(a*.038,b*.052);
            double fx=a*.136+1.9*bend+time*.014,fy=b*.292+3.5*bend;
            double f=cloud(fx,fy),strength=soft(3.92,2.55,time);
            col=col*(1-.22*strength*soft(.41,.61,f));
            col=mix(col,V{254,251,235},strength*soft(.50,.76,f));
        }
        double daylight=soft(-.12,.27,n.dot(light));
        col=col*(.73+.33*sun);
        V night=V{3,10,28}+col*.085;
        col=mix(night,col,daylight);
        double edge=pow(1-face,3)*soft(1500,7000,height);
        col=col+V{17,51,88}*(edge+.28*wideHaze());
        col=mix(col,V{174,227,252},edge*.86);
        // A pair of expanding locator rings track the same point on the sphere.
        if(time>3.18 && time<5.69){
            double r=hypot((lon+122.147)*88,(lat-37.441)*111)/height;
            double show=soft(3.18,3.56,time)*soft(5.69,5.27,time);
            for(double start:{3.27,4.23}){
                double t=time-start;
                if(t>0&&t<1.25){
                    double wave=abs(r-(.01+.08*t));
                    double opacity=soft(.0019,.00035,wave)*soft(1.25,.25,t);
                    col=mix(col,V{255,254,217},opacity*show);
                }
            }
            col=mix(col,V{54,47,32},soft(.019,.009,r)*show*.39);
            col=mix(col,V{255,251,226},soft(.010,.0085,r)*show);
            col=mix(col,V{239,72,37},soft(.0067,.0052,r)*show);
        }
        return col;
    }
    double wideHaze() const{return soft(200,8000,height);}
};
void chunk(ofstream& file,const char* id,const vector<byte_t>& buffer){
    auto integer=[&](uint32_t value){
        for(int i=3;i>=0;i--)file.put(char(value>>(8*i)));
    };
    integer(buffer.size());file.write(id,4);
    uLong crc=crc32(0,(const Bytef*)id,4);
    if(!buffer.empty()){
        file.write((const char*)buffer.data(),buffer.size());
        crc=crc32(crc,buffer.data(),buffer.size());
    }
    integer(crc);
}
void frame(int i,int w,int h,const string &folder){
    Camera cam((i-1)/24.,w,h);
    int channels=i>144?4:3;
    int row=w*channels+1;
    vector<byte_t> raw(h*row);
    for(int y=0;y<h;y++){
        auto pixels=raw.data()+y*row+1;
        for(int x=0;x<w;x++){
            double alpha=1;
            auto color=cam.ray(x+.5-w*.5,h*.5-y-.5,alpha);
            for(double k:{color.x,color.y,color.z})*pixels++=clamp(k+.5,0.,255.);
            if(channels==4)*pixels++=255*alpha;
        }
    }
    char name[80];snprintf(name,sizeof(name),"/zoom-%04d.png",i);
    ofstream file(folder+name,ios::binary);
    file.write("\x89PNG\r\n\x1a\n",8);
    chunk(file,"IHDR",{0,0,byte_t(w>>8),byte_t(w),0,0,byte_t(h>>8),byte_t(h),8,byte_t(channels==4?6:2),0,0,0});
    uLongf len=compressBound(raw.size());
    vector<byte_t> png(len);
    if(compress2(png.data(),&len,raw.data(),raw.size(),1)!=Z_OK)throw runtime_error("compression failed");
    png.resize(len);chunk(file,"IDAT",png);chunk(file,"IEND",{});
    if(!file)throw runtime_error("frame write failed");
}
}
int main(int argc,char**argv){
    bool portrait=false,preview=false;
    for(int a=1;a<argc;a++){
        portrait|=string(argv[a])=="--portrait";
        preview|=string(argv[a])=="--preview";
    }
    int w=portrait?720:1920,h=portrait?1280:1080;
    string folder=portrait?"portrait":"frames";
    if(preview){w/=2;h/=2;folder+="-proof";}
    filesystem::create_directories(folder);
    vector<int> frames;
    if(preview)frames={1,32,54,76,94,109,125,136,144,150};
    else for(int i=1;i<=156;i++)frames.push_back(i);
    atomic<size_t> cursor(0);
    vector<thread> workers;
    for(int i=0;i<8;i++)workers.emplace_back([&]{
        for(size_t j=cursor++;j<frames.size();j=cursor++)frame(frames[j],w,h,folder);
    });
    for(auto& w:workers)w.join();
}
