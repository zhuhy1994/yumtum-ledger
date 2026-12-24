//  Stage.m
//  A small helper that is loaded into YumTum ONLY while a test runs (DYLD_INSERT_LIBRARIES, simulator only).
//  The app, its page and its project are not changed. It does what a finger can't:
//
//    1. opens the page at another address, e.g. "signed out" or "saves fail"  (YT_PAGE),
//       with nothing kept from the test before                                (YT_FRESH)
//    2. catches links that would leave the app and writes them down instead    (YT_OUT/links.txt)
//    3. ends the web page's process, as iOS does when memory is short          (Darwin notification yt.kill-web)
//    4. answers a question about the page: reads YT_OUT/ask.js, writes answer  (Darwin notification yt.ask)
//    5. gives the app a clipboard of its own, so a test never replaces what was copied on the Mac
//    6. asks for the iPhone's on-screen keyboard, also when the Mac's keyboard is connected to the simulator
//
//  Nothing here runs unless YT_OUT is set.

#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <objc/runtime.h>
#import <notify.h>
#import <signal.h>

static NSString *outDir, *page;
static __weak WKWebView *web;

static void writeAtomically(NSString *name, NSString *text) {
    [text writeToFile:[outDir stringByAppendingPathComponent:name] atomically:YES encoding:NSUTF8StringEncoding error:nil];
}

static void replace(Class c, SEL s, id (^make)(IMP old)) {
    Method m = class_getInstanceMethod(c, s);
    if (!m) { NSLog(@"[stage] %@ has no %@", c, NSStringFromSelector(s)); return; }
    IMP old = method_getImplementation(m);
    method_setImplementation(m, imp_implementationWithBlock(make(old)));
}

static void onSignal(const char *name, void (^run)(void)) {
    int token;
    notify_register_dispatch(name, &token, dispatch_get_main_queue(), ^(int t) { run(); });
}

__attribute__((constructor)) static void stage(void) {
    NSDictionary *env = NSProcessInfo.processInfo.environment;
    outDir = env[@"YT_OUT"]; page = env[@"YT_PAGE"];
    if (!outDir.length) return;
    if (env[@"YT_FRESH"]) { // (24 Dec: waiting changes are now in the app's own files, so a fresh phone has none)
        NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
        [NSFileManager.defaultManager removeItemAtURL:[support URLByAppendingPathComponent:@"keep"] error:nil];
    }

    // 1. the first load goes to the address asked for; later loads are the app's own
    replace(WKWebView.class, @selector(loadRequest:), ^id(IMP old) {
        return ^WKNavigation *(WKWebView *me, NSURLRequest *r) {
            BOOL first = web == nil; web = me;
            if (first && page.length) r = [NSURLRequest requestWithURL:[NSURL URLWithString:page relativeToURL:[NSURL URLWithString:@"capacitor://localhost/"]].absoluteURL];
            WKNavigation *(^go)(void) = ^{ return ((WKNavigation *(*)(id, SEL, NSURLRequest *))old)(me, @selector(loadRequest:), r); };
            if (!first || !env[@"YT_FRESH"]) return go();
            [me.configuration.websiteDataStore removeDataOfTypes:WKWebsiteDataStore.allWebsiteDataTypes modifiedSince:NSDate.distantPast completionHandler:^{ go(); }];
            return nil; // Capacitor doesn't use it
        };
    });

    // 2. a link that leaves the app is written down, not followed
    replace(UIApplication.class, @selector(openURL:options:completionHandler:), ^id(IMP old) {
        return ^(UIApplication *me, NSURL *u, NSDictionary *o, void (^done)(BOOL)) {
            NSString *f = [outDir stringByAppendingPathComponent:@"links.txt"], *was = [NSString stringWithContentsOfFile:f encoding:NSUTF8StringEncoding error:nil] ?: @"";
            writeAtomically(@"links.txt", [was stringByAppendingFormat:@"%@\n", u.absoluteString]);
            if (done) done(YES);
        };
    });

    // 3. what iOS does to a web page when memory is short
    onSignal("yt.kill-web", ^{
        SEL s = NSSelectorFromString(@"_webProcessIdentifier");
        WKWebView *w = web;
        pid_t pid = [w respondsToSelector:s] ? ((pid_t (*)(id, SEL))[w methodForSelector:s])(w, s) : 0;
        if (pid > 0) kill(pid, SIGKILL);
        writeAtomically(@"killed.txt", [NSString stringWithFormat:@"%d", pid]);
    });

    // 4. one question at a time: "id\n<javascript expression>" in ask.js; the answer, as JSON, in answer-<id>.json
    onSignal("yt.ask", ^{
        NSString *all = [NSString stringWithContentsOfFile:[outDir stringByAppendingPathComponent:@"ask.js"] encoding:NSUTF8StringEncoding error:nil];
        NSRange nl = [all rangeOfString:@"\n"]; if (nl.location == NSNotFound) return;
        NSString *qid = [all substringToIndex:nl.location], *js = [all substringFromIndex:nl.location + 1];
        [web evaluateJavaScript:[NSString stringWithFormat:@"JSON.stringify((() => (%@))())", js] completionHandler:^(id v, NSError *e) {
            writeAtomically([NSString stringWithFormat:@"answer-%@.json", qid], e ? [NSString stringWithFormat:@"!%@", e.userInfo[@"WKJavaScriptExceptionMessage"] ?: e.localizedDescription] : ([v isKindOfClass:NSString.class] ? v : @"null"));
        }];
    });
    // 5. a private clipboard; "yt.clipboard" writes its text to clipboard.txt
    UIPasteboard *own = [UIPasteboard pasteboardWithUniqueName];
    Method general = class_getClassMethod(UIPasteboard.class, @selector(generalPasteboard));
    method_setImplementation(general, imp_implementationWithBlock(^UIPasteboard *(id c) { return own; }));
    onSignal("yt.clipboard", ^{ writeAtomically(@"clipboard.txt", own.string ?: @""); });

    // 6. with a physical keyboard connected iOS hides its own; forgetting that keyboard's layout brings it back
    [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidBecomeActiveNotification object:nil queue:nil usingBlock:^(NSNotification *n) {
        SEL s = NSSelectorFromString(@"setHardwareLayout:");
        for (UITextInputMode *m in UITextInputMode.activeInputModes)
            if ([m respondsToSelector:s]) ((void (*)(id, SEL, id))[m methodForSelector:s])(m, s, nil);
    }];

    NSLog(@"[stage] ready, page=%@", page);
}
