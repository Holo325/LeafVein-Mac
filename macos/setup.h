// First-run setup and upgrade for the unofficial macOS 0.5.2 port. No administrator privileges.
static int prompt(NSString *title, NSString *body, NSArray *buttons) {
  NSAlert *a = [NSAlert new];
  a.messageText = title;
  a.informativeText = body;
  for (NSString *s in buttons)
    [a addButtonWithTitle:s];
  [NSApp activate];
  return (int)([a runModal] - NSAlertFirstButtonReturn);
}
static BOOL findPython(void) {
  NSMutableArray *locations =
      [NSMutableArray arrayWithObjects:@"/opt/homebrew/bin/python3", @"/usr/local/bin/python3", nil];
  for (int v = 15; v >= 11; --v) {
    [locations
        addObject:[NSString
                      stringWithFormat:@"/Library/Frameworks/Python.framework/Versions/3.%d/bin/python3",
                                       v]];
    [locations addObject:[NSString stringWithFormat:@"/opt/homebrew/bin/python3.%d", v]];
  }
  for (NSString *p in locations) {
    if (![FM isExecutableFileAtPath:p])
      continue;
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:p];
    task.arguments = @[
      @"-I", @"-B", @"-c",
      @"import sys,tomllib;sys.exit(sys.version_info < (3,11) or sys.version_info.major!=3)"
    ];
    if ([task launchAndReturnError:nil]) {
      [task waitUntilExit];
      if (task.terminationStatus == 0) {
        pythonPath = p;
        return YES;
      }
    }
  }
  return NO;
}
static BOOL execute(NSString *script, NSArray *args) {
  NSTask *t = python(script, args);
  if (![t launchAndReturnError:nil])
    return NO;
  [t waitUntilExit];
  return t.terminationStatus == 0;
}
static BOOL fileMatchesResource(NSString *name) {
  NSString *bundled = [NSBundle.mainBundle pathForResource:name ofType:nil];
  if (!bundled)
    return YES;
  NSData *a = [NSData dataWithContentsOfFile:bundled];
  NSData *b = [NSData dataWithContentsOfFile:path(name)];
  return a && b && [a isEqualToData:b];
}
static BOOL prepare(void) {
  if (!findPython()) {
    prompt(@"需要 Python 3.11 或更新的 3.x 版本",
           @"请从 python.org 或 Homebrew 安装 Python 3，再启动本应用。", @[ @"退出" ]);
    return NO;
  }
  NSString *dataRoot = [dir() stringByDeletingLastPathComponent];
  BOOL hadOld = [FM fileExistsAtPath:[dataRoot stringByAppendingPathComponent:@"0.4.3-p1/READY"]];
  BOOL hadBackup = [FM fileExistsAtPath:[dataRoot stringByAppendingPathComponent:@"original.json"]];
  for (NSString *n in @[
         @"READY", @"index.html", @"mac.js", @"mac.css", @"voice.js", @"leaf-usage.js",
         @"cinema/short.mp4", @"layout.js", @"expressions/speaking-body.png",
         @"audio/portrait/ja-0.mp3"
       ]) {
    if ([FM fileExistsAtPath:path(n)])
      continue;
    NSString *body = hadOld
                         ? @"检测到旧版 0.4.3 资料。本次升级至 0.5.2 新增十句彩蛋日配、同步立绘表情、分场景配音与额度环，需导入作者的 "
                           @"v0.5.2 三语 ZIP（约 237 MiB）。原有设置、自定义工坊壁纸与配色备份将自动保留，不运行 Windows 程序。"
                         : @"仅适用于 Apple 芯片、macOS 14 或更新版本和集成 Codex 的 ChatGPT.app。\n\n首次运行需从作者的 "
                           @"v0.5.2 三语 ZIP 导入资源。在线方式会从 GitHub 下载约 237 MiB，SHA-256 "
                           @"校验后仅提取所需资源，不运行 Windows 程序。请先确认你有权使用相关素材。";
    NSInteger choice = prompt(@"LeafVein Mac 0.5.2 · 非官方移植版", body,
                              @[ @"选择本地 ZIP…", @"从 GitHub 下载", @"退出" ]);
    if (choice > 1)
      return NO;
    NSString *source = @"--download";
    if (choice == 0) {
      NSOpenPanel *panel = [NSOpenPanel openPanel];
      panel.allowedContentTypes = @[ UTTypeZIP ];
      panel.allowsMultipleSelection = NO;
      if ([panel runModal] != NSModalResponseOK)
        return NO;
      source = panel.URL.path;
    }
    NSAlert *progress = [NSAlert new];
    progress.messageText = @"正在准备 0.5.2 本地资源";
    progress.informativeText = choice ? @"下载并核验 v0.5.2 三语版 ZIP，请稍候。" : @"正在校验并导入。";
    [progress addButtonWithTitle:@"请稍候"].enabled = NO;
    NSProgressIndicator *spin = [[NSProgressIndicator alloc] initWithFrame:NSMakeRect(0, 0, 280, 14)];
    spin.indeterminate = YES;
    progress.accessoryView = spin;
    [spin startAnimation:nil];
    __block BOOL ok = NO;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
      BOOL imported = execute(@"install_assets", @[ source ]);
      dispatch_async(dispatch_get_main_queue(), ^{
        ok = imported;
        [NSApp stopModal];
      });
    });
    [progress runModal];
    [progress.window orderOut:nil];
    if (!ok) {
      prompt(@"未能安装资源",
             @"请核实 ZIP 为 "
             @"LeafVein-0.5.2-Voice-win-x64."
             @"zip，并检查网络、磁盘空间和文件夹权限。可重新打开本应用后选择本地 ZIP。",
             @[ @"退出" ]);
      return NO;
    }
    if (!hadBackup &&
        prompt(@"资源已就绪",
               @"要将暖白和石墨主题写入 ~/.codex/config.toml "
               @"吗？应用前会保存原主题。也可稍后在菜单栏叶子中选择。",
               @[ @"仅启动浮层", @"应用配色并启动" ]) == 1 &&
        !execute(@"theme", @[ @"apply" ]))
      prompt(@"配色未应用", @"请确认已运行 ChatGPT 的 Codex 且配置格式兼容。浮层可以单独使用。",
             @[ @"继续" ]);
    break;
  }
  if (!fileMatchesResource(@"index.html") || !fileMatchesResource(@"mac.js") ||
      !fileMatchesResource(@"mac.css")) {
    if (!execute(@"install_assets", @[ @"--upgrade" ])) {
      prompt(@"版本更新未完成", @"请检查资源目录权限与剩余空间。", @[ @"退出" ]);
      return NO;
    }
  }
  return YES;
}
