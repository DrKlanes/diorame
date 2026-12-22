import UIKit
import QuickLookThumbnailing

/// Thumbnails of .dior files in the Files app and wherever the system shows a file: the picture the drawing carries of
/// itself (DioThumbnail). A file without one gets the type's plain icon, as before.
class ThumbnailProvider: QLThumbnailProvider {
    override func provideThumbnail(for request: QLFileThumbnailRequest, _ handler: @escaping (QLThumbnailReply?, Error?) -> Void) {
        guard let data = DioThumbnail.picture(of: request.fileURL), let image = UIImage(data: data),
              image.size.width > 0, image.size.height > 0 else {
            handler(nil, CocoaError(.fileReadCorruptFile))
            return
        }
        let fit = min(request.maximumSize.width / image.size.width, request.maximumSize.height / image.size.height)
        let size = CGSize(width: max(1, image.size.width * fit), height: max(1, image.size.height * fit))
        handler(QLThumbnailReply(contextSize: size, currentContextDrawing: {
            image.draw(in: CGRect(origin: .zero, size: size))
            return true
        }), nil)
    }
}
