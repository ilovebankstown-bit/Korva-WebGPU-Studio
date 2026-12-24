# Korva 2.3.1 · Worker reuse check

Extract beside Start-Persist.bat in V2.3. Run Start-Check.bat. The new page opens on port 8806. Keep the original default settings and press Read twice once. Let both playbacks finish, then use Save run JSON at the bottom of the page.

The two passes request the same text. The export includes both reports, worker and page identifiers, request indices, model initialization times, and recent page and worker events. A matching worker ID, sequential request indices and zero second initialization time set reused to true. SamePCM checks the raw audio hashes. The report link is hidden while a request runs to avoid exporting a previous result.

The test does not force a fresh engine before the first pass. Stop cancels the test and releases the worker. This is a diagnostic build. It cannot reconstruct previous sessions.
