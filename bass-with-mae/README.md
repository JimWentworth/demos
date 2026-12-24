# Bass with Mae

[Play in your browser](https://jimwentworth.github.io/demos/bass-with-mae/)

## Add a lesson

From this folder run the following command with Python 3.

    python3 add-lesson.py "String recall" "Find each open string in the order shown." "G D A E" --hint

Add --audio recording.mp3 to include narration. Omit --hint for a recall exercise. The helper writes a lesson file and appends its name to lessons/index.json. Commit those changes and any new audio together. To edit by hand, copy lessons/descending.json, give it a unique filename, edit the contents and append its filename without .json to the index. Keep the existing order for saved progress.

Each step has text, an optional audio path relative to this folder, a prompt, a space-separated list of notes, and an optional hint flag. The supported open strings are E A D G (keys 1–4). Bb and B are played on A (keys T and G). Add multiple steps for more coaching. The pulse and piano modes are dedicated timed exercises. New exercise mechanics require changes in coach.js.

## Preview

Run python3 -m http.server 8000 from this folder and visit http://localhost:8000/ so the browser can load JSON. Progress is stored in the current browser. Existing standalone progress does not transfer automatically. The player evaluates virtual input only.
