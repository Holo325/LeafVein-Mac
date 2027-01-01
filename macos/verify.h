- (void)verify {
  NSArray *commands = @[
    @"updateData({'300':[74,Math.floor(Date.now()/1000)+7200],'10080':[62,Math.floor(Date.now()/1000)+86400*4],stamp:Date.now()/1000,speed:42.5,average:38.2,at:Date.now()/1000});tick(true,3,0,0,'light');menu(3);act('try');[innerWidth,innerHeight,pr.offsetWidth,!!dial,document.hidden,src,window.boxes?.portrait?.width,document.body.style.backgroundColor,getComputedStyle(document.body).backgroundColor,usageNode.dataset.gauge]",
    @"(()=>{menu(0);set('gauge','dial');let d1=usageNode.dataset.gauge;set('gauge','bar');let d2=usageNode.dataset.gauge;set('gauge','cells');return [d1,d2,usageNode.dataset.gauge,!!pr.querySelector('.rl09-dial')]})()",
    @"layout();[dial.open,layoutRoot.querySelector('.panel').offsetWidth,window.boxes?.portrait?.size]",
    @"(()=>{let el=k=>layoutRoot.getElementById('lv-'+k),i=el('opacity-slider');i.value=65;i.oninput();i.onchange();el('undo').click();let was=i.value;el('redo').click();el('save').click();let l=JSON.parse(JSON.stringify(p.layout));ed.load(l);return [was,l.portrait.opacity,window.boxes.portrait.opacity,dial.open]})()",
    @"(()=>{closeMenu();let t=performance.now();let r1=triggerPortraitTap(t);let r2=triggerPortraitTap(t+300);let r3=triggerPortraitTap(t+600);let f3=pr.getAttribute('data-lv-expression');let sp3=pr.style.getPropertyValue('--lv-speaking-face');let day3=pr.style.getPropertyValue('--lv-expression-day');triggerPortraitTap(t+900);let r5=triggerPortraitTap(t+1200);let f5=pr.getAttribute('data-lv-expression');let sp5=pr.style.getPropertyValue('--lv-speaking-face');let day5=pr.style.getPropertyValue('--lv-expression-day');return [r1?.kind,r2?.kind,r3?.kind,r3?.faceId,f3,sp3.includes('speaking-7'),day3.includes('7-day'),r5?.kind,r5?.faceId,f5,sp5.includes('speaking-3'),day5.includes('3-day'),!!pr.querySelector('.lv-speaking')]})()",
    @"(()=>{menu(1);let cleared=!pr.hasAttribute('data-lv-expression');let f0=p.fontEnabled;set('uiFont','PingFang SC');set('fontEnabled',true);let f1=p.fontEnabled&&!$('#fontControls').hidden;set('fontEnabled',false);let f2=!p.fontEnabled&&$('#fontControls').hidden&&p.uiFont==='PingFang SC';set('openingVoice','en');set('portraitVoice','zh');let v=[sceneVoice('opening'),sceneVoice('portrait'),sceneVoice('rest'),sceneVoice('complete')];set('openingVoice','ja');set('portraitVoice','follow');return [cleared,f0,f1,f2,...v]})()",
    @"p.sound=false;p.mode='short';play(true);[video.src,video.muted]",
    @"[playing,video.videoWidth,video.readyState,video.currentTime,video.error?.code||0]",
    @"[video.currentTime,box.style.maskImage,playing]",
    @"[playing,shade.hidden]",
    @"p.mode='full';play(true);[video.src,video.muted]",
    @"[playing,video.videoWidth,video.readyState,video.currentTime,video.error?.code||0]",
    @"finish(true);set('appearance','dark');menu(1);[night,src,!!p.layout]",
    @"p.appearance='sun';loc('北京',39.9,116.41);menu(4);act('diagnostics');[forecast.today.length,window.boxes?.meter?.width,window.boxes?.logo?.width,$('#note').textContent]",
    @"closeMenu();[document.hidden,typeof leafSolar,p.voice,!!window.boxes,quiet()]"
  ];
  NSArray *delays = @[ @.4, @.3, @.5, @.4, @.4, @.4, @.3, @1.6, @3.2, @2.0, @.3, @2.0, @.5, @.6, @.5 ];
  if (checks >= commands.count) {
    [NSApp terminate:nil];
    return;
  }
  int step = checks++;
  dispatch_after(
      dispatch_time(DISPATCH_TIME_NOW, [delays[step] doubleValue] * NSEC_PER_SEC),
      dispatch_get_main_queue(), ^{
        [self->web
            evaluateJavaScript:commands[step]
             completionHandler:^(id a, NSError *e) {
               NSLog(@"CHECK %d %@ %@", step, a ?: @"-",
                     e.userInfo[@"WKJavaScriptExceptionMessage"] ?: @"");
               if (step == 0 || step == 1 || step == 2 || step == 4 || step == 12 || step == 13 || step == 14) {
                 dispatch_after(
                     dispatch_time(DISPATCH_TIME_NOW, 200 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                       WKSnapshotConfiguration *conf = [WKSnapshotConfiguration new];
                       conf.snapshotWidth = @1150;
                       [self->web
                           takeSnapshotWithConfiguration:conf
                                       completionHandler:^(NSImage *im, NSError *error) {
                                         if (im) {
                                           NSData *png =
                                               [[NSBitmapImageRep imageRepWithData:im.TIFFRepresentation]
                                                   representationUsingType:NSBitmapImageFileTypePNG
                                                                properties:@{}];
                                           [png
                                               writeToFile:[NSString
                                                               stringWithFormat:@"work/web-%d.png", step]
                                                atomically:YES];
                                         }
                                         [self verify];
                                       }];
                     });
               } else
                 [self verify];
             }];
      });
}
