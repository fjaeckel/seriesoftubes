import SwiftUI
import AVFoundation

@main
struct SeriesOfTubesApp: App {
    init() {
        // Game sounds mix with other audio and respect the silent switch, like any casual game.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color("LaunchBackground").ignoresSafeArea())
        }
        .commands {
            // iPadOS gives every app a Settings… item (⌘,) that opens the system Settings app. The game's own settings
            // are what a player means, so the item opens those instead.
            CommandGroup(replacing: .appSettings) {
                Button("Settings…") { NotificationCenter.default.post(name: .openGameSettings, object: nil) }
                    .keyboardShortcut(",", modifiers: .command)
            }
        }
    }
}

extension Notification.Name {
    /// ⌘, or Settings… in the menu bar: GameViewController opens the game's settings.
    static let openGameSettings = Notification.Name("es.seriesoftub.openGameSettings")
}

struct GameView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}
