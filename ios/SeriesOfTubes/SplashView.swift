import UIKit

/// The launch screen's logo, kept on screen until the game has drawn, with packets running up the tube into the router
/// and the router pinging as each one lands. iOS draws the launch screen itself as a still picture, so this starts
/// from exactly that picture (the same image, centred the same way) and only adds what moves. With Reduce Motion on,
/// it stays still.
final class SplashView: UIView {
    private let logo = UIImageView(image: UIImage(named: "LaunchLogo"))
    /// The moving parts, in the logo's own units (the app icon's 64-unit logo: the tube is
    /// M14 50 V34 c0-11 8-19 19-19 h12, the router a circle of radius 9 at 47,15).
    private let art = CALayer()

    /// Measured from launch-logo@3x.png: one unit of the logo is 2.135 pt, and the logo's 0,0 is at -10.42,-6.22 pt
    /// from the image's top left corner. Change these with the image.
    private static let unit: CGFloat = 2.135
    private static let origin = CGPoint(x: -10.42, y: -6.22)
    /// One packet's trip up the tube, and the gap between packets: a ping every `gap` seconds.
    private static let trip: CFTimeInterval = 0.9
    private static let gap: CFTimeInterval = 0.3

    override init(frame: CGRect) {
        super.init(frame: frame)
        // The launch screen's blue, solid: the page starts drawing before it has finished loading, and the game should
        // appear all at once when this fades, not around a logo that is still running.
        backgroundColor = UIColor(named: "LaunchBackground")
        logo.contentMode = .center
        logo.frame = bounds
        logo.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        addSubview(logo)
        layer.addSublayer(art)
        if !UIAccessibility.isReduceMotionEnabled { animate() }
    }

    required init?(coder: NSCoder) { fatalError("not used from a storyboard") }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard let size = logo.image?.size else { return }
        // UIImageView centres the image on whole points; the moving parts follow it there.
        let corner = CGPoint(x: ((bounds.width - size.width) / 2).rounded(), y: ((bounds.height - size.height) / 2).rounded())
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        art.bounds = CGRect(x: 0, y: 0, width: 64, height: 64)
        art.anchorPoint = .zero
        art.position = CGPoint(x: corner.x + Self.origin.x, y: corner.y + Self.origin.y)
        art.setAffineTransform(CGAffineTransform(scaleX: Self.unit, y: Self.unit))
        CATransaction.commit()
    }

    private func animate() {
        // The tube's middle line, from its open end to the router's rim (the router covers the rest).
        let tube = UIBezierPath()
        tube.move(to: CGPoint(x: 14, y: 50))
        tube.addLine(to: CGPoint(x: 14, y: 34))
        tube.addCurve(to: CGPoint(x: 33, y: 15), controlPoint1: CGPoint(x: 14, y: 23), controlPoint2: CGPoint(x: 22, y: 15))
        tube.addLine(to: CGPoint(x: 37, y: 15))

        // The router's ping: a ring that grows out of it and fades, once a packet lands. It sits under the packets.
        let ring = CAShapeLayer()
        ring.path = UIBezierPath(arcCenter: .zero, radius: 11, startAngle: 0, endAngle: .pi * 2, clockwise: true).cgPath
        ring.position = CGPoint(x: 47, y: 15)
        ring.fillColor = nil
        ring.strokeColor = UIColor(red: 1, green: 0.31, blue: 0.6, alpha: 1).cgColor
        ring.lineWidth = 2
        ring.opacity = 0
        art.addSublayer(ring)
        let grow = CABasicAnimation(keyPath: "transform.scale")
        grow.fromValue = 1
        grow.toValue = 1.7
        let fade = CABasicAnimation(keyPath: "opacity")
        fade.fromValue = 0.8
        fade.toValue = 0
        let ping = CAAnimationGroup()
        ping.animations = [grow, fade]
        ping.duration = Self.gap
        ping.timingFunction = CAMediaTimingFunction(name: .easeOut)
        ping.repeatCount = .infinity
        // The first packet is already part way up when the logo appears: its ping comes when it lands.
        let packets = Int((Self.trip / Self.gap).rounded())
        ping.beginTime = CACurrentMediaTime() + Self.trip / Double(packets)
        ring.add(ping, forKey: "ping")

        // The packets: white dots, evenly spaced along the tube, so one is on its way from the very first frame.
        for i in 0..<packets {
            let dot = CAShapeLayer()
            dot.path = UIBezierPath(arcCenter: .zero, radius: 2.2, startAngle: 0, endAngle: .pi * 2, clockwise: true).cgPath
            dot.fillColor = UIColor.white.cgColor
            dot.position = CGPoint(x: 14, y: 50)
            dot.opacity = 0
            art.addSublayer(dot)
            let run = CAKeyframeAnimation(keyPath: "position")
            run.path = tube.cgPath
            run.calculationMode = .paced
            let show = CAKeyframeAnimation(keyPath: "opacity")
            show.values = [0, 1, 1, 0]
            show.keyTimes = [0, 0.12, 0.85, 1]
            let trip = CAAnimationGroup()
            trip.animations = [run, show]
            trip.duration = Self.trip
            trip.timingFunction = CAMediaTimingFunction(name: .easeIn)
            trip.repeatCount = .infinity
            // Started part way through its trip: the last one lands after one gap, when the first ping comes.
            trip.timeOffset = Self.gap * Double(i)
            dot.add(trip, forKey: "trip")
        }
    }
}
