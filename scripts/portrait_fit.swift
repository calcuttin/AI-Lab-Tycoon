// swift scripts/portrait_fit.swift (macOS). Measure only the bundled game art.
// Store dimensionless ratios in eye-distance units, independent of crop and roll.
import Vision
import Foundation
import ImageIO

func image(_ path: String) -> CGImage {
    let url=URL(fileURLWithPath:path) as CFURL
    return CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(url,nil)!,0,nil)!
}
// A small scalar field for the skin vertices. Sample in the coordinate
// system of the neutral sculpt. Remove broad left/right lighting and leave
// the articulated lids, brows, nostrils and mouth to the mesh.
var pigments=[String]()
// The optional Blender bake uses these unrounded, local image coordinates.
// Vision and Blender both measure y upwards from the bottom edge.
var landmarks=[ [String:[[CGFloat]]] ]()
let columns=44, rows=68

func measure(_ photo: CGImage) throws -> [Int] {
    let request=VNDetectFaceLandmarksRequest()
    try VNImageRequestHandler(cgImage: photo).perform([request])
    guard let f=request.results?.first?.landmarks, let left=f.leftEye, let right=f.rightEye,
          let nose=f.nose, let mouth=f.outerLips, let contour=f.faceContour,
          let lb=f.leftEyebrow, let rb=f.rightEyebrow else { fatalError("Missing landmarks") }
    let size=CGSize(width:photo.width,height:photo.height)
    func points(_ region: VNFaceLandmarkRegion2D) -> [CGPoint] {
        region.pointsInImage(imageSize:size)
    }
    func mean(_ pts: [CGPoint]) -> CGPoint {
        let n=CGFloat(pts.count)
        return CGPoint(x:pts.map(\.x).reduce(0,+)/n,y:pts.map(\.y).reduce(0,+)/n)
    }
    func pairs(_ region: VNFaceLandmarkRegion2D) -> [[CGFloat]] {
        points(region).map { [$0.x/size.width,$0.y/size.height] }
    }
    landmarks.append(["left":pairs(left),"right":pairs(right),"jaw":pairs(contour),
                      "lb":pairs(lb),"rb":pairs(rb),"lips":pairs(mouth),"nose":pairs(nose),
                      "inner":f.innerLips.map(pairs) ?? []])
    let a=mean(points(left)), b=mean(points(right)), center=mean([a,b])
    let dx=b.x-a.x, dy=b.y-a.y, distance=dx*dx+dy*dy
    func align(_ region: VNFaceLandmarkRegion2D) -> [CGPoint] {
        points(region).map { p in
            let x=p.x-center.x,y=p.y-center.y
            return CGPoint(x:(x*dx+y*dy)/distance,y:(x*dy-y*dx)/distance)
        }
    }
    func span(_ values:[CGFloat]) -> CGFloat { values.max()! - values.min()! }
    func width(_ pts:[CGPoint]) -> CGFloat { span(pts.map(\.x)) }
    let jaw=align(contour), lips=align(mouth), bridge=align(nose)
    let eyes=[align(left),align(right)]
    let eyeWidth=(width(eyes[0])+width(eyes[1]))/2
    let aperture=(span(eyes[0].map(\.y))+span(eyes[1].map(\.y)))/2
    let brow=mean(align(lb)+align(rb))
    // Width, jaw, chin, eye size, lid opening, brow height, nose width
    // and length, mouth width, vertical position, chin distance.
    let measurements=[width(jaw),width(Array(jaw.dropFirst(4).dropLast(4))),
       width(Array(jaw.dropFirst(6).dropLast(6))),eyeWidth,aperture,-brow.y,
       width(bridge),bridge.map(\.y).max()!,width(lips),mean(lips).y,jaw.map(\.y).max()!]
    // Measure the silhouette at matched heights. A few portraits are
    // turned, so use the full chord rather than mirroring the nearer cheek.
    func chord(_ height: CGFloat) -> CGFloat {
        let y=height*measurements[10]
        var xs=[CGFloat]()
        for (a,b) in zip(jaw,jaw.dropFirst()) where y>=min(a.y,b.y) && y<max(a.y,b.y) {
            xs.append(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y))
        }
        return xs.count>=2 ? span(xs)/width(jaw) : 0
    }
    func corners(_ pts:[CGPoint]) -> (CGPoint,CGPoint) {
        let sorted=pts.sorted{$0.x<$1.x}
        return (sorted.first!,sorted.last!)
    }
    let (ml,mr)=corners(lips)
    let smile=mean(lips).y-(ml.y+mr.y)/2
    let slopes=eyes.map { eye -> CGFloat in
        let (l,r)=corners(eye)
        return mean(eye).x<0 ? r.y-l.y : l.y-r.y
    }
    let contourFit:[CGFloat]=[chord(0.36),chord(0.58),chord(0.76),chord(0.9),
         smile,span(lips.map(\.y)),(slopes[0]+slopes[1])/2,ml.y-mr.y]
    let w=photo.width,h=photo.height
    var rgba=[UInt8](repeating:0,count:w*h*4)
    rgba.withUnsafeMutableBytes { buffer in
        let bitmap=CGContext(data:buffer.baseAddress,width:w,height:h,bitsPerComponent:8,
             bytesPerRow:4*w,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
        bitmap.draw(photo,in:CGRect(x:0,y:0,width:w,height:h))
    }
    func light(_ x:CGFloat,_ y:CGFloat) -> CGFloat {
        let px=Int(center.x+x*dx+y*dy)
        let py=Int(center.y+x*dy-y*dx)
        let index=4*((h-1-min(h-1,max(0,py)))*w+min(w-1,max(0,px)))
        return (CGFloat(rgba[index])*2+CGFloat(rgba[index+1])*3+CGFloat(rgba[index+2]))/6
    }
    let tip=mean(Array(bridge.dropFirst().dropLast()))
    let mouthMid=mean(lips)
    let anchors:[(CGFloat,CGFloat,CGFloat)]=[
        (-70,0,-1),(-21,brow.x,brow.y),(0,0,0),
        (41,tip.x,measurements[7]),(63,mouthMid.x,mouthMid.y),
        (106,mean(Array(jaw.dropFirst(7).dropLast(7))).x,measurements[10])]
    func sample(_ x:CGFloat,_ y:CGFloat) -> CGFloat {
        let i=anchors.firstIndex(where:{$0.0>y}) ?? anchors.count-1
        let (a,ax,ay)=anchors[i-1],(b,bx,by)=anchors[i]
        let f=(y-a)/(b-a), distance=abs(x)
        let blend=exp(-pow((y-64)/19,2))
        let scale=1+blend*(width(lips)/0.83-1)*0.68
        let u=x/70*scale+(ax+(bx-ax)*f)*max(0,1-distance/100)
        return light(u,ay+(by-ay)*f)
    }
    func baseline(_ side:CGFloat) -> CGFloat {
        let cheek=(0..<12).map{sample(side*(30+CGFloat($0%4)*5),22+CGFloat($0/4)*4)}
        let forehead=(0..<8).map{sample(side*(8+CGFloat($0)*4),-35)}
        return max(28,(cheek+forehead).sorted()[11])
    }
    let l=baseline(-1), r=baseline(1)
    var field=[UInt8]()
    for j in 0..<rows {
        let y=CGFloat(j)*2.5-62
        for i in 0..<columns {
            let x=CGFloat(i)*4-86, a=abs(x)
            let ref=(r+l)/2+(r-l)*max(-1,min(1,x/40))/2
            var gain=sample(x,y)/ref-1
            // Do not import glasses, teeth or hair onto skin.
            gain*=max(0,min(1,(abs(y+6)-17)/9+(16-a)/17))
            gain*=max(0,min(1,(abs(y-63)-9)/6+(a-33)/10))
            gain*=max(0,min(1,(77-a-max(0,y-35)*0.59)/17))
            gain*=max(0,min(1,min((56+y)/16,(106-y)/12)))
            field.append(UInt8(clamping:Int(128+gain*151)))
        }
    }
    pigments.append(try (Data(field) as NSData).compressed(using:.zlib).base64EncodedString())
    return (measurements+contourFit).map { Int(($0*1000).rounded()) }
}
var fits=[[Int]]()
for sheet in ["a","b"] {
    let atlas=image("public/team/portraits-\(sheet).jpg")
    let w=CGFloat(atlas.width)/5
    for tile in 0..<25 {
        let crop=CGRect(x:CGFloat(tile%5)*w,y:CGFloat(tile/5)*w,width:w,height:w)
        fits.append(try measure(atlas.cropping(to:crop)!))
        let pixels=crop.integral
        landmarks[landmarks.count-1]["tile"]=[[pixels.minX,CGFloat(atlas.height)-pixels.maxY],
                                                [pixels.width,pixels.height]]
    }
}
for i in 1...100 {
    let file=String(format:"public/images/staff/staff-%02d-640.jpg",i)
    fits.append(try measure(image(file)))
}
if CommandLine.arguments.count==2 {
    let output=URL(fileURLWithPath:CommandLine.arguments[1])
    try JSONEncoder().encode(landmarks).write(to:output,options:.atomic)
}
let json="[\n"+fits.map {String(describing:$0)}.joined(separator:",\n")+"\n]\n"
try json.write(toFile:"src/data/portraitFit.json",atomically:true,encoding:.utf8)
print("Measured",fits.filter{!$0.isEmpty}.count,"of",fits.count)
try pigments.joined(separator:"\n").write(toFile:"src/data/skinTones.txt",atomically:true,encoding:.utf8)
