namespace Tandoku.App;

using System.Diagnostics;
using Foundation;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;
using UIKit;
using UniformTypeIdentifiers;

internal static class MacCatalystFilmDatabasePicker
{
    public static async Task<FileResult?> PickAsync()
    {
        var yamlType = UTType.CreateFromExtension("yaml") ?? UTTypes.PlainText;
        var ymlType = UTType.CreateFromExtension("yml") ?? UTTypes.PlainText;
        using var picker = new UIDocumentPickerViewController(
            [yamlType, ymlType, UTTypes.PlainText],
            asCopy: true)
        {
            AllowsMultipleSelection = false,
        };

        var completion = new TaskCompletionSource<FileResult?>(
            TaskCreationOptions.RunContinuationsAsynchronously);

        EventHandler<UIDocumentPickedAtUrlsEventArgs>? pickedHandler = null;
        EventHandler? cancelledHandler = null;

        pickedHandler = (_, eventArgs) =>
        {
            Debug.WriteLine($"Picker returned {eventArgs.Urls.Length} file.");
            if (eventArgs.Urls.FirstOrDefault()?.Path is not string path)
            {
                completion.TrySetException(
                    new InvalidDataException("The selected file did not have a readable local copy."));
                return;
            }

            completion.TrySetResult(new FileResult(path));
        };
        cancelledHandler = (_, _) =>
        {
            Debug.WriteLine("File selection canceled.");
            completion.TrySetResult(null);
        };

        picker.DidPickDocumentAtUrls += pickedHandler;
        picker.WasCancelled += cancelledHandler;

        try
        {
            var controller = Platform.GetCurrentUIViewController()
                ?? throw new InvalidOperationException("Could not find the active app window.");
            Debug.WriteLine("Presenting the Mac document picker.");
            await controller.PresentViewControllerAsync(picker, animated: true);
            Debug.WriteLine("Waiting for the Mac document picker result.");
            return await completion.Task;
        }
        finally
        {
            picker.DidPickDocumentAtUrls -= pickedHandler;
            picker.WasCancelled -= cancelledHandler;
        }
    }
}
