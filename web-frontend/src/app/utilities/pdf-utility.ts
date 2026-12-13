import { TranslateService } from "@ngx-translate/core";
import { jsPDF } from 'jspdf';
import { customerInfo } from 'environments/environment';
import { StoringOrderTankItem } from "app/data-sources/storing-order-tank";
import { Utility } from "./utility";
import html2canvas from "html2canvas";
import { CustomerCompanyItem } from "app/data-sources/customer-company";
import autoTable, { RowInput, Styles } from 'jspdf-autotable';
import { KoreanFontHelper } from "./korean-font-helper";


interface BoxTextOptions {
  x: number;
  y: number;
  width: number;
  height: number;

  text: string | string[];

  borderColor?: [number, number, number];
  fillColor?: [number, number, number];
  textColor?: [number, number, number];

  font?: 'helvetica' | 'times' | 'courier';
  fontStyle?: 'normal' | 'bold' | 'italic';
  fontSize?: number;

  paddingX?: number;
  paddingY?: number;
  radius?: number; // for rounded rectangle
  lineWidth?: number;
}


export class PDFUtility {
  // static addText(pdf: jsPDF, content: string, topPos: number, leftPost: number, fontSize: number,
  //   bold: boolean = false, fontFamily: string = 'helvetica', wrap: boolean = false, maxWidth: number = 0,
  //   underline: boolean = false, textColor: string = '#000000'): number {
  //   var crtY = topPos;
  //   pdf.saveGraphicsState();
  //   const fontStyle = bold ? 'bold' : 'normal';
  //   pdf.setTextColor(textColor);
  //   if (wrap) {
  //     pdf.setFont(fontFamily, fontStyle);
  //     pdf.setFontSize(fontSize); // Title font size 
  //     pdf.text(content, leftPost, topPos, { maxWidth: maxWidth });
  //   }
  //   else {
  //     pdf.setFont(fontFamily, fontStyle);
  //     pdf.setFontSize(fontSize); // Title font size 
  //     pdf.text(content, leftPost, topPos);
  //   }

  //   if (underline) {
  //     const textWidth = pdf.getStringUnitWidth(content) * fontSize / pdf.internal.scaleFactor;
  //     const underlineY = topPos + 0.8; // Adjust as needed for spacing under text
  //     pdf.setLineWidth(0.1);
  //     pdf.line(leftPost, underlineY, leftPost + textWidth, underlineY);
  //   }



  //   pdf.restoreGraphicsState();
  //   return crtY + fontSize * 0.3528; // return next Y (bottom of printed text)
  // }


  static addText(
    pdf: jsPDF,
    content: string,
    topPos: number,
    leftPos: number,
    fontSize: number,
    bold: boolean = false,
    fontFamily: string = 'helvetica',
    wrap: boolean = false,
    maxWidth: number = 0,
    underline: boolean = false,
    textColor: string = '#000000'
  ): number {
    let crtY = topPos;
    const text = content ?? '';

    // Switch to the Korean font if the text contains Hangul
    let activeFont = fontFamily;
    if (KoreanFontHelper.hasKorean(text)) {
      // Check this pdf instance, not just the static flag,
      // because the font lives in each jsPDF instance's VFS
      const registered = !!pdf.getFontList()[KoreanFontHelper.getFontName()];
      if (registered || KoreanFontHelper.initialize(pdf)) {
        activeFont = KoreanFontHelper.getFontName();
      } else {
        console.warn('Korean font unavailable, falling back to', fontFamily);
      }
    }

    const fontStyle = bold ? 'bold' : 'normal';
    pdf.setFont(activeFont, fontStyle);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(textColor);

    if (activeFont == KoreanFontHelper.getFontName()) {
      console.log('addText debug', {
        text,
        codepoints: [...text].slice(0, 8).map(c => c.charCodeAt(0).toString(16)),
        requestedFont: activeFont,
        requestedStyle: fontStyle,
        currentFont: pdf.getFont(),   // check fontName and fontStyle here
        fontList: pdf.getFontList()
      });
    }

    // Handle wrapping (after setFont so widths are measured with the right font)
    let lines: string[] = [text];
    if (wrap && maxWidth > 0) {
      lines = pdf.splitTextToSize(text, maxWidth);
    }

    // Print the text line(s)
    pdf.text(lines, leftPos, crtY);

    // Calculate total text height
    const lineHeight = fontSize * 0.3528 * 1.2;
    const totalHeight = lines.length * lineHeight;

    // Handle underline for all lines
    if (underline) {
      lines.forEach((line, index) => {
        const textWidth = pdf.getStringUnitWidth(line) * fontSize / pdf.internal.scaleFactor;
        const underlineY = crtY + (index * lineHeight) + 0.8;
        pdf.setLineWidth(0.1);
        pdf.line(leftPos, underlineY, leftPos + textWidth, underlineY);
      });
    }

    return crtY + totalHeight;
  }

  static addText_b1(
    pdf: jsPDF,
    content: string,
    topPos: number,
    leftPos: number,
    fontSize: number,
    bold: boolean = false,
    fontFamily: string = 'helvetica',
    wrap: boolean = false,
    maxWidth: number = 0,
    underline: boolean = false,
    textColor: string = '#000000'
  ): number {
    let crtY = topPos;
    // pdf.saveGraphicsState();

    const fontStyle = bold ? 'bold' : 'normal';
    pdf.setFont(fontFamily, fontStyle);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(textColor);

    // Handle wrapping
    let lines: string[] = [content];
    if (wrap && maxWidth > 0) {
      lines = pdf.splitTextToSize(content, maxWidth);
    }

    // Print the text line(s)
    pdf.text(lines, leftPos, crtY);

    // Calculate total text height
    const lineHeight = fontSize * 0.3528 * 1.2; // 1.2 is line spacing multiplier
    const totalHeight = lines.length * lineHeight;

    // Handle underline for all lines
    if (underline) {
      lines.forEach((line, index) => {
        const textWidth = pdf.getStringUnitWidth(line) * fontSize / pdf.internal.scaleFactor;
        const underlineY = crtY + (index * lineHeight) + 0.8;
        pdf.setLineWidth(0.1);
        pdf.line(leftPos, underlineY, leftPos + textWidth, underlineY);
      });
    }

    // pdf.restoreGraphicsState();
    return crtY + totalHeight; // Return Y position after printed text
  }


  static addReportTitle(pdf: jsPDF, title: string, pageWidth: number, leftMargin: number, rightMargin: number,
    topPosition: number, fontSize: number = 14, underline: boolean = true, additionalBufferX: number = 0,
    textColor: string = '#000000', restrictPos: boolean = true) {
    pdf.setFontSize(fontSize); // Title font size 
    pdf.setTextColor(textColor);
    const titleWidth = pdf.getStringUnitWidth(title) * pdf.getFontSize() / pdf.internal.scaleFactor;
    let titleX = (pageWidth - titleWidth) / 2; // Centering the title

    if (restrictPos) {
      if (topPosition <= 10) {
        topPosition = 11; // sequence page report title
      }
      else if (topPosition >= 40 && topPosition <= 50) {
        topPosition = 40;
      }
    }

    titleX += additionalBufferX;
    title = title.toUpperCase();
    pdf.text(title, titleX, topPosition); // Position it at the top

    // pdf.setLineDashPattern([0, 0], 0);

    // pdf.setLineWidth(0.1); // Set line width for underline

    if (underline) {
      pdf.setLineWidth(0.1);
      // Set dashed line pattern
      pdf.setLineDashPattern([0.01, 0.01], 0.1);
      pdf.line(titleX, topPosition + 1, titleX + titleWidth + 1, topPosition + 1); // Draw the line under the title
    }
  }

  static addReportTitle2(pdf: jsPDF, title: string, pageWidth: number, leftMargin: number, rightMargin: number,
    topPosition: number, fontSize: number = 14, underline: boolean = true, additionalBufferX: number = 0,
    textColor: string = '#000000', restrictPos: boolean = true): number {
    pdf.setFontSize(fontSize);
    pdf.setTextColor(textColor);
    const titleWidth = pdf.getStringUnitWidth(title) * pdf.getFontSize() / pdf.internal.scaleFactor;
    let titleX = (pageWidth - titleWidth) / 2;

    if (restrictPos) {
      if (topPosition <= 10) {
        topPosition = 11;
      }
      else if (topPosition >= 40 && topPosition <= 50) {
        topPosition = 40;
      }
    }

    titleX += additionalBufferX;
    pdf.text(title, titleX, topPosition);

    if (underline) {
      pdf.setLineWidth(0.1);
      pdf.setLineDashPattern([0.01, 0.01], 0.1);
      pdf.line(titleX, topPosition + 1, titleX + titleWidth + 1, topPosition + 1);
    }

    const textHeight = fontSize * 0.75;
    const underlineHeight = underline ? 1 : 0;
    const totalHeight = textHeight + underlineHeight;

    return totalHeight;
  }

  static AddTextAtRightCornerPage(
  pdf: jsPDF,
  text: string,
  pageWidth: number,
  leftMargin: number,
  rightMargin: number,
  topPosition: number,
  fontSize: number,
  textColor: string = '#000000'
) {
  const content = (text ?? '').normalize('NFC');

  // Remember the current font so it can be restored after drawing
  const prev = pdf.getFont();
  const prevName = prev.fontName;
  const prevStyle = prev.fontStyle;

  // Switch to the Korean font only if the text contains Hangul,
  // keeping the current style (normal/bold)
  if (KoreanFontHelper.hasKorean(content) && KoreanFontHelper.initialize(pdf)) {
    try {
      pdf.setFont(KoreanFontHelper.getFontName(), prevStyle);
    } catch {
      pdf.setFont(KoreanFontHelper.getFontName(), 'normal');
    }
  }

  pdf.setFontSize(fontSize);
  pdf.setTextColor(textColor);

  // Measure AFTER the font is set
  let titleWidth = pdf.getStringUnitWidth(content) * pdf.getFontSize() / pdf.internal.scaleFactor;
  titleWidth += 0.5;
  const titleX = (pageWidth - titleWidth) - rightMargin;

  pdf.text(content, titleX, topPosition);

  // Restore the previous font
  try {
    pdf.setFont(prevName, prevStyle);
  } catch {
    pdf.setFont(prevName, 'normal');
  }

  // pdf.setLineDashPattern([0, 0], 0);
  // pdf.setLineWidth(0.1);
  // pdf.line(titleX, topPosition + 2, titleX + titleWidth, topPosition + 2);
}

  static AddTextAtRightCornerPage_b1(pdf: jsPDF, text: string, pageWidth: number, leftMargin: number, rightMargin: number, topPosition: number,
    fontSize: number, textColor: string = '#000000') {
    pdf.setFontSize(fontSize); // Title font size 
    pdf.setTextColor(textColor);
    var titleWidth = pdf.getStringUnitWidth(text) * pdf.getFontSize() / pdf.internal.scaleFactor;
    titleWidth += 0.5;
    const titleX = (pageWidth - titleWidth) - rightMargin; // Centering the title

    pdf.text(text, titleX, topPosition); // Position it at the top

    // pdf.setLineDashPattern([0, 0], 0);
    // Draw underline for the title
    // pdf.setLineWidth(0.1); // Set line width for underline
    // pdf.line(titleX, topPosition+2, titleX + titleWidth, topPosition+2); // Draw the line under the title
  }

  static AddTextAtCenterPage(
  pdf: jsPDF,
  text: string,
  pageWidth: number,
  leftMargin: number,
  rightMargin: number,
  topPosition: number,
  fontSize: number,
  fontFamily: string = 'helvetica',
  bold: boolean = false
) {
  const content = (text ?? '').normalize('NFC');
  const fontStyle = bold ? 'bold' : 'normal';

  // Switch to the Korean font if the text contains Hangul
  let activeFont = fontFamily;
  if (KoreanFontHelper.hasKorean(content) && KoreanFontHelper.initialize(pdf)) {
    activeFont = KoreanFontHelper.getFontName();
  }

  try {
    pdf.setFont(activeFont, fontStyle);
  } catch (e) {
    console.warn(`Font '${activeFont}' style '${fontStyle}' unavailable, using normal`, e);
    pdf.setFont(activeFont, 'normal');
  }
  pdf.setFontSize(fontSize);

  // Measure AFTER the font is set
  const titleWidth = pdf.getStringUnitWidth(content) * pdf.getFontSize() / pdf.internal.scaleFactor;
  const titleX = (pageWidth - titleWidth) / 2 + 1; // centered, +1 as in your original

  pdf.text(content, titleX, topPosition);
}

  static AddTextAtCenterPage_b1(pdf: jsPDF, text: string, pageWidth: number, leftMargin: number, rightMargin: number,
    topPosition: number, fontSize: number, fontFamily: string = 'helvetica', bold: boolean = false) {
    pdf.setFont(fontFamily, bold ? "bold" : "normal");
    pdf.setFontSize(fontSize); // Title font size 
    const titleWidth = pdf.getStringUnitWidth(text) * pdf.getFontSize() / pdf.internal.scaleFactor;
    var titleX = (pageWidth - titleWidth) / 2; // Centering the title
    titleX += 1;
    pdf.text(text, titleX, topPosition); // Position it at the top

    // pdf.setLineDashPattern([0, 0], 0);
    // Draw underline for the title
    // pdf.setLineWidth(0.1); // Set line width for underline
    // pdf.line(titleX, topPosition+2, titleX + titleWidth, topPosition+2); // Draw the line under the title
  }

  static previewPDF_window(pdf: jsPDF, win: Window) {
    const pdfBlob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);

    // Try opening in a new window
    //const newWindow = window.open(blobUrl, '_blank','noopener,noreferrer');

    if (win) {
      win.location.href = blobUrl;
    }
  }

  static previewPDF(pdf: jsPDF, fileName: string = 'document.pdf') {
    const pdfBlob = pdf.output('blob');

    const blobUrl = URL.createObjectURL(pdfBlob);
    // Try opening in a new window
    const newWindow = window.open(blobUrl, '_blank');
    //const newWindow = window.open(blobUrl, fileName);

    if (!newWindow) {
      pdf.save(fileName);
    } else {
      // Cleanup the URL after some time
      setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
      }, 10000); // Increased delay to ensure the PDF loads
    }
  }


  static previewPDF_new(pdf: jsPDF, fileName: string = 'document.pdf') {
    // 🧾 Set metadata
    pdf.setProperties({
      title: 'My Custom PDF',
      subject: 'Demo of jsPDF metadata',
      author: 'Your Name or Company',
      keywords: 'jsPDF, Angular, demo',
      creator: 'Angular App'
    });

    const pdfBlob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    // Try opening in a new window
    //const newWindow = window.open(blobUrl, '_blank');
    const newWindow = window.open(blobUrl);
    // Optionally download
    setTimeout(() => {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'my-file.pdf'; // Set the desired filename
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }, 1000); // Delay to avoid immediate doubl

    // if (!newWindow) {
    //   pdf.save(fileName);
    // } else {
    //   // Cleanup the URL after some time
    //   setTimeout(() => {
    //     URL.revokeObjectURL(blobUrl);
    //   }, 10000); // Increased delay to ensure the PDF loads
    // }
  }

  static async addHeaderWithCompanyLogoWithTitleSubTitle_Portrait(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService, // Inject TranslateService
    title: string,
    subTitle: string,
    subtitlePos: number = 0,
    bufferSubtitle: number = 0
  ): Promise<number> {
    var startY = topMargin;
    await this.addHeaderWithCompanyLogo_Portriat_r2(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);
    if (title != null && title != '') {
      title = title.toUpperCase();
      startY = this.addReportTitle_Portrait(pdf, title, pageWidth, leftMargin, rightMargin);
    }

    if (subTitle != null && subTitle != '') {
      startY = this.addReportSubTitle_Portrait(pdf, subTitle, pageWidth, leftMargin + bufferSubtitle, rightMargin + bufferSubtitle, subtitlePos);
    }

    return startY;
  }

  static addReportTitle_Portrait(pdf: jsPDF, title: string, pageWidth: number, leftMargin: number, rightMargin: number): number {
    let startY = 0;
    var titleFontSize = this.TitleFontSize();
    startY = this.TitlePositionY_Portrait();
    title = title.toUpperCase();
    this.AddTextAtCenterPage(pdf, title, pageWidth, leftMargin, rightMargin, startY, titleFontSize);
    return startY;
  }

  static addReportSubTitle_Portrait(pdf: jsPDF, subTitle: string, pageWidth: number, leftMargin: number, rightMargin: number, subTitlePos: number = 0): number {
    let startY = 0;
    // var subTitleFontSize = this.SubTitleFontSize_Portrait_enlarge();
    var subTitleFontSize = this.SubTitleFontSize_Portrait();
    startY = this.SubTitlePositionY_Portrait();
    if (subTitlePos == 0) {
      this.AddTextAtRightCornerPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
    }
    else {
      this.AddTextAtCenterPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
    }
    //  this.AddTextAtRightCornerPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
    return startY;
  }

  static async addFooterWithPageNumberAndCompanyLogo_Portrait(pdf: jsPDF, pageWidth: number, topMargin: number, bottomMargin: number,
    leftMargin: number, rightMargin: number, translateService: TranslateService, pagePositions: { page: number, x: number, y: number }[],
    showPurposeLegend: boolean = false, showTankStatusLegend: boolean = false) {
    var fontSize = 8
    var totalPages = pdf.getNumberOfPages();
    var Statuslegend = Utility.getTankStatusLegend();
    var Purposelegend = Utility.getPurposeLegend();
    for (const { page, x, y } of pagePositions) {
      pdf.setDrawColor(0, 0, 0); // black line color
      pdf.setLineWidth(0.1);
      pdf.setLineDashPattern([0.01, 0.01], 0.1);
      pdf.setFontSize(fontSize);
      pdf.setPage(page);

      const lineBuffer = 13;
      pdf.text(`Page ${page} of ${totalPages}`, pdf.internal.pageSize.width - 14, pdf.internal.pageSize.height - 8, { align: 'right' });
      pdf.line(leftMargin, pdf.internal.pageSize.height - lineBuffer, pageWidth - rightMargin, pdf.internal.pageSize.height - lineBuffer);

      if (showPurposeLegend) {

        pdf.text(`${Purposelegend}`, leftMargin + 1, pdf.internal.pageSize.height - 8, { align: 'left' });
      }

      if (showTankStatusLegend) {
        var posY: number = pdf.internal.pageSize.height - 8;
        if (showPurposeLegend) {
          posY += fontSize / 2;
        }
        pdf.text(`${Statuslegend}`, leftMargin + 1, posY, { align: 'left' });
      }

      if (page > 1) {
        await Utility.addHeaderWithCompanyLogo_Portrait(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);
      }
    }// Add Second Page, Add For Loop
  }

  static async addHeaderWithCompanyLogo_Portrait(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService // Inject TranslateService
  ): Promise<void> {

    await this.addHeaderWithCompanyLogo_Portriat_r2(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);
  }
  static async addHeaderWithCompanyLogo_Portriat_old(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService // Inject TranslateService
  ): Promise<void> {

    const translatedLangText: any = {};
    const langText = {
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
    };

    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }

    pdf.setLineWidth(0.1);
    // Set dashed line pattern
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    // Draw top line
    pdf.line(leftMargin, topMargin, (pageWidth - rightMargin), topMargin);

    // Define header height
    const heightHeader: number = 22;

    // Draw bottom line
    pdf.line(leftMargin, topMargin + heightHeader, (pageWidth - rightMargin), topMargin + heightHeader);

    // Add company name
    var bufferY_CompanyName = 6;
    pdf.setFontSize(12);
    const companyNameWidth = pdf.getStringUnitWidth(customerInfo.companyName) * pdf.getFontSize();
    let posX = leftMargin + 36.5; //pageWidth / 1.75;
    let posY = topMargin + bufferY_CompanyName;
    pdf.text(customerInfo.companyName, posX, posY);

    // Add company address
    var fontSize = 7.5;
    pdf.setFontSize(fontSize);
    posX -= 10.5;
    posY += 8;
    pdf.text(customerInfo.companyAddress, posX, posY);

    // Add phone, fax
    let nextLine = `${translatedLangText.PHONE}: ${customerInfo.companyPhone}`;
    posX += 4;
    posY += 4;
    pdf.text(nextLine, posX, posY);
    nextLine = `${translatedLangText.FAX}: ${customerInfo.companyFax}`;
    nextLine = `${translatedLangText.WEB}: ${customerInfo.companyWebsite}`;
    pdf.text(nextLine, posX + 39, posY);

    // Add website, company UEN
    // nextLine = `${translatedLangText.WEB}: ${customerInfo.companyWebsite}`;
    posX += 15;
    posY = topMargin + bufferY_CompanyName + 4;
    nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    pdf.text(nextLine, posX, posY);

    // pdf.text(nextLine, posX + 39, posY);

    // // Load and add company logo
    // const imgUrl = customerInfo.companyReportLogo;
    // const img = new Image();

    // // Wait for the image to load
    // await new Promise<void>((resolve, reject) => {
    //   img.onload = () => resolve();
    //   img.onerror = () => reject(new Error('Failed to load image'));
    //   img.src = imgUrl;
    // });
    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    const bufferY_logo = 2;
    const posX1_img = pageWidth / 1.5; //leftMargin + 5;
    const posY1_img = topMargin + bufferY_logo;
    // Calculate dimensions to fit your desired space while maintaining aspect ratio
    // const maxWidth = 60.5; // Your desired width
    // const maxHeight = 20; // Maximum height you want to allow
    const maxWidth = 60.5; // Your desired width
    const maxHeight = 17; // Maximum height you want to allow
    const aspectRatio = height / width;

    let finalWidth = maxWidth;
    let finalHeight = maxWidth * aspectRatio;

    // If the calculated height exceeds maxHeight, recalculate
    if (finalHeight > maxHeight) {
      finalHeight = maxHeight;
      finalWidth = maxHeight / aspectRatio;
    }

    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, finalWidth, finalHeight);


  }

  static async addHeaderWithCompanyLogo_Portriat2(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService
  ): Promise<number> {

    const translatedLangText: any = {};
    const langText = {
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
    };

    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key];
      }
    }

    pdf.setLineWidth(0.1);
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    pdf.line(leftMargin, topMargin, (pageWidth - rightMargin), topMargin);

    const heightHeader: number = 28;

    pdf.line(leftMargin, topMargin + heightHeader, (pageWidth - rightMargin), topMargin + heightHeader);

    pdf.setFontSize(12);
    const companyNameWidth = pdf.getStringUnitWidth(customerInfo.companyName) * pdf.getFontSize();
    let posX = leftMargin + 36.5;
    let posY = topMargin + 8;
    pdf.text(customerInfo.companyName, posX, posY);

    pdf.setFontSize(10);
    posX -= 20.5;
    posY += 10;
    pdf.text(customerInfo.companyAddress, posX, posY);

    let nextLine = `${translatedLangText.PHONE}: ${customerInfo.companyPhone}`;
    posX += 8;
    posY += 5;
    pdf.text(nextLine, posX, posY);
    nextLine = `${translatedLangText.FAX}: ${customerInfo.companyFax}`;
    nextLine = `${translatedLangText.WEB}: ${customerInfo.companyWebsite}`;
    pdf.text(nextLine, posX + 42, posY);

    posX += 20;
    posY = topMargin + 8 + 5;
    nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    pdf.text(nextLine, posX, posY);

    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    const posX1_img = pageWidth / 1.5;
    const posY1_img = topMargin + 6;
    const maxWidth = 60.5;
    const maxHeight = 17;
    const aspectRatio = height / width;

    let finalWidth = maxWidth;
    let finalHeight = maxWidth * aspectRatio;

    if (finalHeight > maxHeight) {
      finalHeight = maxHeight;
      finalWidth = maxHeight / aspectRatio;
    }

    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, finalWidth, finalHeight);

    const imageBottom = posY1_img + finalHeight - topMargin;
    const textBottom = 23; // topMargin + 8 + 10 + 5 - topMargin
    const totalHeight = Math.max(heightHeader, imageBottom, textBottom);

    return totalHeight;
  }


  static async addHeaderWithCompanyLogoWithTitleSubTitle_Landscape(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService, // Inject TranslateService
    title: string,
    subTitle: string,
    subTitlePos: number = 0
  ): Promise<number> {
    var startY = topMargin;
    await this.addHeaderWithCompanyLogo_Landscape_r2(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);
    if (title != null && title != '') {

      // var titleFontSize = this.TitleFontSize();
      // startY = this.TitlePositionY_Landscape();
      // this.AddTextAtCenterPage(pdf, title, pageWidth, leftMargin, rightMargin, startY, titleFontSize); 
      title = title.toUpperCase();
      startY = this.addReportTitle_Landscape(pdf, title, pageWidth, leftMargin, rightMargin);

    }

    if (subTitle != null && subTitle != '') {
      //  var subTitleFontSize = this.SubTitleFontSize_Landscape();
      //  startY = this.SubTitlePositionY_Landscape();
      //  this.AddTextAtRightCornerPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
      startY = this.addReportSubTitle_Landscape(pdf, subTitle, pageWidth, leftMargin, rightMargin, subTitlePos);
    }

    return startY;
  }

  static addReportTitle_Landscape(pdf: jsPDF, title: string, pageWidth: number, leftMargin: number, rightMargin: number): number {
    let startY = 0;
    var titleFontSize = this.TitleFontSize();
    startY = this.TitlePositionY_Landscape();
    title = title.toUpperCase();
    this.AddTextAtCenterPage(pdf, title, pageWidth, leftMargin, rightMargin, startY, titleFontSize);
    return startY;
  }

  static addReportSubTitle_Landscape(pdf: jsPDF, subTitle: string, pageWidth: number, leftMargin: number, rightMargin: number, subTitlePos: number = 0): number {
    let startY = 0;
    var subTitleFontSize = this.SubTitleFontSize_Landscape_enlarge();
    startY = this.SubTitlePositionY_Landscape();
    if (subTitlePos == 0) {
      this.AddTextAtRightCornerPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
    }
    else {
      this.AddTextAtCenterPage(pdf, subTitle, pageWidth, leftMargin, rightMargin, startY, subTitleFontSize);
    }
    return startY;
  }

  static async addFooterWithPageNumberAndCompanyLogo_Landscape(pdf: jsPDF, pageWidth: number, topMargin: number, bottomMargin: number,
    leftMargin: number, rightMargin: number, translateService: TranslateService, pagePositions: { page: number; x: number; y: number; }[],
    showPurposeLegend: boolean = false, showTankStatusLegend: boolean = false): Promise<void> {
    var fontSize = PDFUtility.RightSubTitleFontSize();
    var totalPages = pdf.getNumberOfPages();
    var Purposelegend = Utility.getPurposeLegend();
    var Statuslegend = Utility.getTankStatusLegend();
    for (const { page, x, y } of pagePositions) {
      pdf.setDrawColor(0, 0, 0); // black line color
      pdf.setLineWidth(0.1);
      pdf.setLineDashPattern([0.01, 0.01], 0.1);
      pdf.setFontSize(fontSize);
      pdf.setPage(page);

      const lineBuffer = 13;
      pdf.text(`Page ${page} of ${totalPages}`, pdf.internal.pageSize.width - 14, pdf.internal.pageSize.height - 8, { align: 'right' });
      pdf.line(leftMargin, pdf.internal.pageSize.height - lineBuffer, pageWidth - rightMargin, pdf.internal.pageSize.height - lineBuffer);

      if (page > 1) {
        await Utility.addHeaderWithCompanyLogo_Landscape(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);
      }
      if (showPurposeLegend) {

        //  pdf.text(`${Purposelegend}`, leftMargin + 1, pdf.internal.pageSize.height - 8, { align: 'left' });
      }
      if (showTankStatusLegend) {
        var posY: number = pdf.internal.pageSize.height - 8;
        // if(showPurposeLegend){
        //   posY+=fontSize/2;
        // }
        pdf.text(`${Statuslegend}`, leftMargin + 1, posY, { align: 'left' });
      }
    }// Add Second Page, Add For Loop
  }

  static async addHeaderWithCompanyLogo_Landscape(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService // Inject TranslateService
  ): Promise<void> {

    await this.addHeaderWithCompanyLogo_Landscape_r2(pdf, pageWidth, topMargin, bottomMargin, leftMargin, rightMargin, translateService);

  }
  static async addHeaderWithCompanyLogo_Landscape_old(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService // Inject TranslateService
  ): Promise<void> {

    const translatedLangText: any = {};
    const langText = {
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
    };

    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }
    pdf.setLineWidth(0.1);
    // Set dashed line pattern
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    // Draw top line
    pdf.line(leftMargin, topMargin, (pageWidth - rightMargin), topMargin);

    // Define header height
    const heightHeader: number = 28;

    // Draw bottom line
    pdf.line(leftMargin, topMargin + heightHeader, (pageWidth - rightMargin), topMargin + heightHeader);

    // Add company name
    pdf.setFontSize(12);
    const companyNameWidth = pdf.getStringUnitWidth(customerInfo.companyName) * pdf.getFontSize();
    let posX = pageWidth / 3.5;
    let posY = topMargin + 8;
    pdf.text(customerInfo.companyName, posX, posY);

    // Add company address
    pdf.setFontSize(10);
    posX -= 20.5;
    posY += 5 + 5;
    pdf.text(customerInfo.companyAddress, posX, posY);

    // Add phone, fax
    let nextLine = `${translatedLangText.PHONE}: ${customerInfo.companyPhone}`;
    posX += 8;
    posY += 5;
    pdf.text(nextLine, posX, posY);
    nextLine = `${translatedLangText.FAX}: ${customerInfo.companyFax}`;
    nextLine = `${translatedLangText.WEB}: ${customerInfo.companyWebsite}`;
    pdf.text(nextLine, posX + 42, posY);

    // Add website, company UEN
    // nextLine = `${translatedLangText.WEB}: ${customerInfo.companyWebsite}`;
    // posX += 0;
    // posY += 5;
    posX += 20;
    posY = topMargin + 8 + 5;
    nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    pdf.text(nextLine, posX, posY);
    // nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    // pdf.text(nextLine, posX + 39, posY);

    // // Load and add company logo
    // const imgUrl = customerInfo.companyReportLogo;
    // const img = new Image();

    // // Wait for the image to load
    // await new Promise<void>((resolve, reject) => {
    //   img.onload = () => resolve();
    //   img.onerror = () => reject(new Error('Failed to load image'));
    //   img.src = imgUrl;
    // });
    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    // Add the image to the PDF
    // const posX1_img = pageWidth / 1.45;
    // const posY1_img = topMargin + 1;
    const posX1_img = pageWidth / 1.3;
    const posY1_img = topMargin + 5;



    const maxWidth = 60.5; // Your desired width
    const maxHeight = 17; // Maximum height you want to allow
    // const maxWidth = 77.5; // Your desired width
    // const maxHeight = 25; // Maximum height you want to allow
    const aspectRatio = height / width;

    let finalWidth = maxWidth;
    let finalHeight = maxWidth * aspectRatio;

    // If the calculated height exceeds maxHeight, recalculate
    if (finalHeight > maxHeight) {
      finalHeight = maxHeight;
      finalWidth = maxHeight / aspectRatio;
    }


    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, finalWidth, finalHeight);// (imageElement, format, x, y, width, height)
    // const imgHeight = heightHeader - 0;
    // const imgWidth = 70;
    //pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, width, height,'',"FAST"); // (imageElement, format, x, y, width, height)
  }


  static async drawRectangleBox(
    doc: jsPDF,
    x: number,
    y: number,
    width: number,
    height: number,
    options?: {
      lineWidth?: number;
      lineColor?: string;
      fillColor?: string;
      borderRadius?: number;
      dashed?: boolean;
      dashPattern?: number[];
    }
  ) {
    // Save the current graphics state
    doc.saveGraphicsState();

    // Set default options
    const {
      lineWidth = 0.3,
      lineColor = '#000000',
      fillColor = undefined,
      borderRadius = 0,
      dashed = false,
      dashPattern = [3, 2],
    } = options || {};

    // Set line properties
    doc.setLineWidth(lineWidth);
    doc.setDrawColor(lineColor);

    // Set fill if provided
    if (fillColor) {
      doc.setFillColor(fillColor);
    }

    // Set dashed line if requested
    if (dashed) {
      doc.setLineDashPattern(dashPattern, 0);
    }

    // Draw the rectangle
    if (borderRadius > 0) {
      // Draw a rounded rectangle
      doc.roundedRect(x, y, width, height, borderRadius, borderRadius, fillColor ? 'FD' : 'D');
    } else {
      // Draw a regular rectangle
      doc.rect(x, y, width, height, fillColor ? 'FD' : 'D');
    }

    // Restore the graphics state
    doc.restoreGraphicsState();
  }

  static removeDeletedInGateAndOutGate(sot: StoringOrderTankItem) {
    sot.in_gate = sot?.in_gate?.filter(i => i.delete_dt == null || i.delete_dt == 0) || [];
    sot.out_gate = sot?.out_gate?.filter(i => i.delete_dt == null || i.delete_dt == 0) || [];
    sot.cleaning = sot?.cleaning?.filter(i => i.delete_dt == null || i.delete_dt == 0) || [];
    sot.repair = sot?.repair?.filter(i => i.delete_dt == null || i.delete_dt == 0) || [];
  }

  static DisplayLastTest(sot: StoringOrderTankItem): string {
    var lastTest: string = '';
    this.removeDeletedInGateAndOutGate(sot);

    if (sot.in_gate?.[0]?.in_gate_survey) {
      var last_test_dt: Date = new Date();
      if (sot.in_gate?.[0]?.in_gate_survey?.test_dt) {
        last_test_dt = Utility.convertDate(sot.in_gate?.[0]?.in_gate_survey?.test_dt) as Date || new Date();
      }

      lastTest = sot.in_gate?.[0]?.in_gate_survey?.test_class_cv || "";
      lastTest += ` ${Utility.convertDateToStr_MonthYear(last_test_dt)}`;//` ${Utility.convertDateToStr(last_test_dt)}`;
      if (sot.in_gate?.[0]?.in_gate_survey?.last_test_cv) {
        lastTest += ` ${(sot.in_gate?.[0]?.in_gate_survey?.last_test_cv == "2.5" ? "(A)" : "(H)")}`;
      }
      //nextTest = this.cvDS.getCodeDescription(sot.in_gate?.[0]?.in_gate_survey?.next_test_cv, this.testTypeCvList) || '';
    }

    if (sot.out_gate?.[0]?.out_gate_survey) {
      var last_test_dt: Date = new Date();
      if (sot.out_gate?.[0]?.out_gate_survey?.test_dt) {
        last_test_dt = Utility.convertDate(sot.out_gate?.[0]?.out_gate_survey?.test_dt) as Date || new Date();
      }

      lastTest = sot.out_gate?.[0]?.out_gate_survey?.test_class_cv || "";
      lastTest += ` ${Utility.convertDateToStr_MonthYear(last_test_dt)}`; //` ${Utility.convertDateToStr(last_test_dt)}`;
      if (sot.out_gate?.[0]?.out_gate_survey?.last_test_cv) {
        lastTest += ` ${(sot.out_gate?.[0]?.out_gate_survey?.last_test_cv == "2.5" ? "(A)" : "(H)")}`;
      }
    }
    // if (this.queryType == 1) {
    //   //lastTest = this.cvDS.getCodeDescription(sot.in_gate?.[0]?.in_gate_survey?.last_test_cv, this.testTypeCvList) || '';
    // }
    // else {
    //   lastTest = this.cvDS.getCodeDescription(sot.out_gate?.[0]?.out_gate_survey?.last_test_cv, this.testTypeCvList) || '';
    // }
    return lastTest;
  }

  static DisplayNextTest(sot: StoringOrderTankItem): string {
    var nextTest: string = '';
    var yearsToAdd = 2.5;
    var next_test_dt: Date = new Date();
    this.removeDeletedInGateAndOutGate(sot);
    if (sot.in_gate?.[0]?.in_gate_survey) {
      if (sot.in_gate?.[0]?.in_gate_survey?.test_dt) {
        next_test_dt = Utility.convertDate(sot.in_gate?.[0]?.in_gate_survey?.test_dt) as Date || new Date();
      }

      next_test_dt.setMonth(next_test_dt.getMonth() + (yearsToAdd * 12));
      // nextTest = sot.in_gate?.[0]?.in_gate_survey?.test_class_cv||"";
      nextTest += ` ${Utility.convertDateToStr_MonthYear(next_test_dt)}`;//` ${Utility.convertDateToStr(next_test_dt)}`;
      if (sot.in_gate?.[0]?.in_gate_survey?.last_test_cv) {
        nextTest += ` ${(sot.in_gate?.[0]?.in_gate_survey?.next_test_cv == "2.5" ? "(A)" : "(H)")}`;
      }
      //nextTest = this.cvDS.getCodeDescription(sot.in_gate?.[0]?.in_gate_survey?.next_test_cv, this.testTypeCvList) || '';
    }

    if (sot.out_gate?.[0]?.out_gate_survey) {
      nextTest = "";
      if (sot.out_gate?.[0]?.out_gate_survey?.test_dt) {
        next_test_dt = Utility.convertDate(sot.out_gate?.[0]?.out_gate_survey?.test_dt) as Date || new Date();
      }
      next_test_dt.setMonth(next_test_dt.getMonth() + (yearsToAdd * 12));
      //nextTest = sot.in_gate?.[0]?.in_gate_survey?.test_class_cv||"";
      nextTest += ` ${Utility.convertDateToStr_MonthYear(next_test_dt)}`;
      if (sot.out_gate?.[0]?.out_gate_survey?.last_test_cv) {
        nextTest += ` ${(sot.in_gate?.[0]?.in_gate_survey?.next_test_cv == "2.5" ? "(A)" : "(H)")}`;
      }
    }
    return nextTest;
  }

  static isSelectedDateGreaterThanToday(selectedMonth: number, selectedYear: number): boolean {
    // Get today's date
    const today = new Date();
    const currentMonth = today.getMonth() + 1; // getMonth() returns 0-11, so add 1
    const currentYear = today.getFullYear();

    // Compare the selected year and month with today's year and month
    if (selectedYear > currentYear) {
      return true; // Selected year is greater
    } else if (selectedYear === currentYear && selectedMonth > currentMonth) {
      return true; // Selected year is the same, but month is greater
    }

    return false; // Selected date is not greater than today
  }

  static async loadPDFImage_old(
    imgUrl: string,
    maxWidth?: number,
    maxHeight?: number
  ): Promise<{ img: HTMLImageElement; width: number; height: number }> {
    const img = new Image();

    return new Promise((resolve, reject) => {
      img.onload = () => {
        let { naturalWidth: width, naturalHeight: height } = img;

        if (maxWidth || maxHeight) {
          const aspectRatio = width / height;

          if (maxWidth && maxHeight) {
            // Fit within both bounds
            if (width > maxWidth || height > maxHeight) {
              if (width / maxWidth > height / maxHeight) {
                width = maxWidth;
                height = width / aspectRatio;
              } else {
                height = maxHeight;
                width = height * aspectRatio;
              }
            }
          } else if (maxWidth) {
            if (width > maxWidth) {
              width = maxWidth;
              height = width / aspectRatio;
            }
          } else if (maxHeight) {
            if (height > maxHeight) {
              height = maxHeight;
              width = height * aspectRatio;
            }
          }
        }



        resolve({
          img,
          width,
          height,
        });
      };

      img.onerror = () => reject(new Error(`Failed to load image from ${imgUrl}`));
      img.src = imgUrl;
    });
  }

  static async loadPDFImage(
    imgUrl: string,
    maxWidth?: number,
    maxHeight?: number,
    quality: number = 1 // JPEG/WEBP compression quality (0–1)
  ): Promise<{ dataUrl: string; width: number; height: number }> {
    const img = new Image();
    img.crossOrigin = 'Anonymous'; // Needed if image is from another origin

    return new Promise((resolve, reject) => {
      img.onload = () => {
        let { naturalWidth: width, naturalHeight: height } = img;

        const aspectRatio = width / height;

        if (maxWidth || maxHeight) {
          if (maxWidth && maxHeight) {
            if (width > maxWidth || height > maxHeight) {
              if (width / maxWidth > height / maxHeight) {
                width = maxWidth;
                height = width / aspectRatio;
              } else {
                height = maxHeight;
                width = height * aspectRatio;
              }
            }
          } else if (maxWidth && width > maxWidth) {
            width = maxWidth;
            height = width / aspectRatio;
          } else if (maxHeight && height > maxHeight) {
            height = maxHeight;
            width = height * aspectRatio;
          }
        }

        // Draw to canvas and compress
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Failed to get canvas context'));

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality); // or 'image/webp'

        resolve({
          dataUrl,
          width,
          height,
        });
      };

      img.onerror = () => reject(new Error(`Failed to load image from ${imgUrl}`));
      img.src = imgUrl;
    });
  }


  static convertMmToPt(pdf: jsPDF): jsPDF {
    // Verify the source document is in mm
    var doc: any = pdf;

    // Conversion factor: 1mm = 2.83464567pt
    const mmToPtFactor = 2.83464567;

    // Create new document with pt units
    const newDoc = new jsPDF({
      unit: 'pt',
      compress: true,
      orientation: doc.internal.pageSize.width > doc.internal.pageSize.height ? 'landscape' : 'portrait'
    });

    // Copy document properties
    if (doc.internal.getDocumentProperties) {
      newDoc.setProperties(doc.internal.getDocumentProperties());
    }

    // Process all pages
    const totalPages = doc.getNumberOfPages();

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      doc.setPage(pageNum);

      // Convert page dimensions
      const mmWidth = doc.internal.pageSize.getWidth();
      const mmHeight = doc.internal.pageSize.getHeight();
      const ptWidth = mmWidth * mmToPtFactor;
      const ptHeight = mmHeight * mmToPtFactor;

      // Add new page if needed
      if (pageNum > 1) {
        newDoc.addPage([ptWidth, ptHeight]);
      } else {
        // Resize first page
        newDoc.internal.pageSize.width = ptWidth;
        newDoc.internal.pageSize.height = ptHeight;
      }

      // Copy all content (this is a simplified approach)
      // Note: In current jsPDF versions, you need to track content yourself
      // For text:
      if (doc.internal.pages[pageNum]?.texts) {
        doc.internal.pages[pageNum].texts.forEach((text: any) => {
          newDoc.text(
            text.text,
            text.x * mmToPtFactor,
            text.y * mmToPtFactor,
            {
              angle: text.angle || 0,
              align: text.align || 'left',
              baseline: text.baseline || 'top'
            }
          );
        });
      }

      // For lines:
      if (doc.internal.pages[pageNum]?.lines) {
        doc.internal.pages[pageNum].lines.forEach((line: any) => {
          newDoc.line(
            line.x1 * mmToPtFactor,
            line.y1 * mmToPtFactor,
            line.x2 * mmToPtFactor,
            line.y2 * mmToPtFactor,
            line.style
          );
        });
      }
    }

    return newDoc;
  }

  static async captureFullCardImage(card: HTMLElement): Promise<string> {
    // Clone the card into a hidden, absolutely positioned container
    const clone = card.cloneNode(true) as HTMLElement;
    clone.style.position = 'absolute';
    clone.style.top = '80px';
    clone.style.left = '300px';
    clone.style.zIndex = '-9999'; // Prevent interaction
    clone.style.visibility = 'visible';
    clone.style.opacity = '1';
    clone.style.pointerEvents = 'none';
    document.body.appendChild(clone);

    // Render the cloned element into canvas
    const canvas = await html2canvas(clone, {
      scrollY: -window.scrollY, // Prevent scroll offset distortion
      useCORS: true,
      backgroundColor: null,
      scale: 2, // Optional: improve quality
    });

    // Clean up
    document.body.removeChild(clone);

    // Convert to image
    return canvas.toDataURL('image/jpeg', 0.8);
  }

  static async addHeaderWithCompanyLogo_Portriat_r1(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService, // Inject TranslateService
    customerCompany: CustomerCompanyItem
  ): Promise<void> {

    const translatedLangText: any = {};
    const langText = {
      CUSTOMER: 'COMMON-FORM.CUSTOMER',
      ISSUE_DATE: 'COMMON-FORM.ISSUE-DATE',
      VALID_THROUGH: 'COMMON-FORM.VALID-THROUGH',
    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }


    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    const bufferX = 135;
    const posX1_img = leftMargin + bufferX;
    const posY1_img = topMargin + 6;
    const aspectRatio = height / width;
    const w = 55;
    const h = aspectRatio * w;

    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, w, h); // (imageElement, format, x, y, width, height)


    pdf.setLineWidth(0.1);
    // Set dashed line pattern
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    var yPos = topMargin + 27;
    // Draw top line
    pdf.line(leftMargin, yPos, (pageWidth - rightMargin), yPos);

    let posX = leftMargin;
    let posY = topMargin;
    var buffer = 40
    var textColor = '#666666';
    var IssDate = `${translatedLangText.ISSUE_DATE}: ${Utility.convertDateToStr(new Date())}`;
  }

  static async addHeaderWithCompanyLogo_Portriat_r2(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService, // Inject TranslateService
    // customerCompany: CustomerCompanyItem
  ): Promise<void> {

    const translatedLangText: any = {};
    const langText = {
      CUSTOMER: 'COMMON-FORM.CUSTOMER',
      ISSUE_DATE: 'COMMON-FORM.ISSUE-DATE',
      VALID_THROUGH: 'COMMON-FORM.VALID-THROUGH',

    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }

    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    // const bufferX = 135;
    // const posX1_img = leftMargin + bufferX;
    const posY1_img = topMargin + this.CompanyLogoTopBuffer();
    const aspectRatio = height / width;
    const w = 58;
    const h = aspectRatio * w;
    const posX1_img = pageWidth - rightMargin - w;
    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, w, h); // (imageElement, format, x, y, width, height)


    pdf.setLineWidth(0.1);
    // Set dashed line pattern
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    let posY = topMargin + 10;
    let posX = leftMargin;
    var yPosCmpInfo = await this.ReportHeader_CompanyInfo_Portrait_r2(pdf, pageWidth, posY, bottomMargin, leftMargin, rightMargin, translateService);

    // var yPos = topMargin + 21;
    var yPos = yPosCmpInfo + 2;
    // Draw top line
    pdf.line(leftMargin, yPos, (pageWidth - rightMargin), yPos);

  }

  static async ReportHeader_CompanyInfo_Portrait_r2(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService
  ) {
    // KoreanFontHelper.testKoreanFontStandalone(pdf);
    // Initialize Korean font
    const koreanAvailable = KoreanFontHelper.initialize(pdf);
    if (!koreanAvailable) {
      console.warn('⚠️ Korean font not available - Korean characters will not display');
    }

    // const koreanAvailable=false;
    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;

    const langText = {
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
      T: 'COMMON-FORM.T',
      W: 'COMMON-FORM.W',
    };

    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }

    topMargin -= 5.5;
    var fontSize = 9;
    var textColor = '#000000';
    var maxWidth = 95;
    posY = topMargin;
    var bufferGap = 3.5;

    // 1. Company Name
    this.addTextWithFont(pdf, customerInfo.companyName, posY, leftMargin, fontSize, 'helvetica');
    posY += bufferGap;

    // 2. CRN
    let nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    this.addTextWithFont(pdf, nextLine, posY, leftMargin, fontSize, 'helvetica');
    posY += bufferGap;

    // 3. ADDRESS - Parse and render properly
    const parsedAddress = KoreanFontHelper.parseAddress(customerInfo.companyAddress);

    // Render English part first
    if (parsedAddress.englishPart) {
      const wrappedLines = pdf.splitTextToSize(parsedAddress.englishPart, this.CompanyDisplayAddressMaxLength_portrait());
      for (const line of wrappedLines) {
        pdf.setFont('helvetica');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(textColor);
        pdf.text(line, leftMargin, posY);
        posY += bufferGap + 0.5;
      }
    }

    // When rendering Korean text, just use the font name directly
    if (parsedAddress.hasKorean && parsedAddress.koreanPart) {
      if (koreanAvailable) {
        // The font is already registered, just set it
        var koreanFontName = KoreanFontHelper.getFontName();
        pdf.setFont(koreanFontName);
        pdf.setFontSize(fontSize);
        pdf.setTextColor(textColor);

        const koreanLines = pdf.splitTextToSize(parsedAddress.koreanPart, this.CompanyDisplayAddressMaxLength_portrait());
        for (const line of koreanLines) {
          pdf.text(line, leftMargin, posY);
          posY += bufferGap + 0.5;
        }
      } else {
        // Fallback
        pdf.setFont('helvetica');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(textColor);
        pdf.text('[Korean text - font not available]', leftMargin, posY);
        posY += bufferGap + 0.5;
      }
    }

    // 4. Phone and Website
    nextLine = `${translatedLangText.T}: ${customerInfo.companyPhone}`;
    nextLine += this.addSpaces(3);
    nextLine += `${translatedLangText.W}: ${customerInfo.companyWebsite}`;
    this.addTextWithFont(pdf, nextLine, posY, leftMargin, fontSize, 'helvetica');

    return posY;
  }


  static async ReportHeader_CompanyInfo_Portrait_r3(pdf: jsPDF,
    pageWidth: number, topMargin: number,
    bottomMargin: number, leftMargin: number,
    rightMargin: number, translateService: TranslateService) {

    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;

    const langText = {
      // GST_REG: 'COMMON-FORM.GST-REG',
      // PHONE: 'COMMON-FORM.PHONE',
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
      T: 'COMMON-FORM.T',
      W: 'COMMON-FORM.W',
    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }

    topMargin -= 1.5;
    var fontSize = 9;
    var startY = topMargin;
    var textColor = '#000000';
    var maxWidth = 95;
    var bufferY_CompanyName = fontSize;
    posY = topMargin;

    this.addText(pdf, customerInfo.companyName, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);

    var bufferGap = 3.5;
    posY += bufferGap;
    let nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    this.addText(pdf, nextLine, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);


    // Add company address
    posY += bufferGap;
    this.addText(pdf, customerInfo.companyAddress, posY, leftMargin, fontSize, false, 'helvetica', true, this.CompanyDisplayAddressMaxLength(), false, textColor);

    if (customerInfo.companyAddress.length > this.CompanyAddressMaxLengthPerLine()) {
      posY += bufferGap + 0.5;
    }
    // Add phone, fax
    nextLine = `${translatedLangText.T}: ${customerInfo.companyPhone}`;
    nextLine += this.addSpaces(3);
    nextLine += `${translatedLangText.W}: ${customerInfo.companyWebsite}`;
    posY += bufferGap;
    this.addText(pdf, nextLine, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);
    return posY;
  }

  static async addHeaderWithCompanyLogo_Landscape_r2(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService, // Inject TranslateService
    // customerCompany: CustomerCompanyItem
  ): Promise<void> {

    const translatedLangText: any = {};
    const langText = {
      CUSTOMER: 'COMMON-FORM.CUSTOMER',
      ISSUE_DATE: 'COMMON-FORM.ISSUE-DATE',
      VALID_THROUGH: 'COMMON-FORM.VALID-THROUGH',
    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }


    const { dataUrl, width, height } = await this.loadPDFImage(customerInfo.companyReportLogo, 1000, undefined);

    // const bufferX = 135;

    const posY1_img = topMargin + this.CompanyLogoTopBuffer();
    const aspectRatio = height / width;
    const w = 58;
    const h = aspectRatio * w;
    const posX1_img = pageWidth - rightMargin - w;
    pdf.addImage(dataUrl, 'JPEG', posX1_img, posY1_img, w, h); // (imageElement, format, x, y, width, height)


    pdf.setLineWidth(0.1);
    // Set dashed line pattern
    pdf.setLineDashPattern([0.01, 0.01], 0.1);

    let posX = leftMargin;
    let posY = topMargin + 10;

    var yPosCmpInfo = await this.ReportHeader_CompanyInfo_Landscape_r2(pdf, pageWidth, posY, bottomMargin, leftMargin, rightMargin, translateService);
    var yPos = yPosCmpInfo + 2;
    // var yPos = topMargin + 21;
    // Draw top line
    pdf.line(leftMargin, yPos, (pageWidth - rightMargin), yPos);




  }

  static async ReportHeader_CompanyInfo_Landscape_r3(pdf: jsPDF,
    pageWidth: number, topMargin: number,
    bottomMargin: number, leftMargin: number,
    rightMargin: number, translateService: TranslateService) {

    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;

    const langText = {
      // GST_REG: 'COMMON-FORM.GST-REG',
      // PHONE: 'COMMON-FORM.PHONE',
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
      T: 'COMMON-FORM.T',
      W: 'COMMON-FORM.W',


    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }


    topMargin -= 1.5;
    var fontSize = 9;
    var startY = topMargin;
    var textColor = '#000000';
    var maxWidth = 95;
    var bufferY_CompanyName = fontSize;
    posY = topMargin;



    this.addText(pdf, customerInfo.companyName, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);

    var bufferGap = 3.5;
    posY += bufferGap;
    let nextLine = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    this.addText(pdf, nextLine, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);


    // Add company address
    posY += bufferGap;
    this.addText(pdf, customerInfo.companyAddress, posY, leftMargin, fontSize, false, 'helvetica', true, this.CompanyDisplayAddressMaxLength(), false, textColor);


    if (customerInfo.companyAddress.length > this.CompanyAddressMaxLengthPerLine()) {
      posY += bufferGap + 0.5;
    }

    // Add phone, fax
    nextLine = `${translatedLangText.T}: ${customerInfo.companyPhone}`;
    nextLine += this.addSpaces(3);
    nextLine += `${translatedLangText.W}: ${customerInfo.companyWebsite}`;
    posY += bufferGap;
    this.addText(pdf, nextLine, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);
    return posY;



  }

  static async ReportHeader_CompanyInfo_Landscape_r2(
    pdf: jsPDF,
    pageWidth: number,
    topMargin: number,
    bottomMargin: number,
    leftMargin: number,
    rightMargin: number,
    translateService: TranslateService
  ) {


    const koreanAvailable = KoreanFontHelper.initialize(pdf);
    if (!koreanAvailable) {
      console.warn('⚠️ Korean font not available - Korean characters will not display');
    }
    // KoreanFontHelper.initialize(pdf);
    // const koreanLoaded = this.initializeKoreanFont(pdf);
    // if (!koreanLoaded) {
    //   console.warn('⚠️ Korean font not loaded - Korean characters may not display correctly');
    // }


    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;

    const langText = {
      // GST_REG: 'COMMON-FORM.GST-REG',
      // PHONE: 'COMMON-FORM.PHONE',
      PHONE: 'COMMON-FORM.PHONE',
      FAX: 'COMMON-FORM.FAX',
      WEB: 'COMMON-FORM.WEB',
      CRN: 'COMMON-FORM.CRN',
      T: 'COMMON-FORM.T',
      W: 'COMMON-FORM.W',


    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }


    topMargin -= 5.5;
    const fontSize = 9;
    posY = topMargin;
    const bufferGap = 3.5;
    const maxWidth = 95;
    const textColor = '#000000';
    const leftX = leftMargin;

    // 1. Company Name (usually English)
    this.setFontForText(pdf, customerInfo.companyName, fontSize);
    this.addText(pdf, customerInfo.companyName, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);

    // 2. CRN
    posY += bufferGap;
    const crnText = `${translatedLangText.CRN}: ${customerInfo.companyUen}`;
    this.setFontForText(pdf, crnText, fontSize);
    this.addText(pdf, crnText, posY, leftMargin, fontSize, false, 'helvetica', true, maxWidth, false, textColor);

    posY += bufferGap;

    // 3. ADDRESS - Parse and render properly
    const parsedAddress = KoreanFontHelper.parseAddress(customerInfo.companyAddress);

    // Render English part first
    if (parsedAddress.englishPart) {
      // Split English address into multiple lines if needed
      const wrappedLines = pdf.splitTextToSize(parsedAddress.englishPart, maxWidth);
      for (const line of wrappedLines) {
        pdf.setFont('helvetica');
        pdf.setFontSize(fontSize);
        pdf.text(line, leftX, posY);
        posY += bufferGap + 0.5;
      }
    }

    // Render Korean part with Korean font
    if (parsedAddress.hasKorean && parsedAddress.koreanPart) {
      // Use Korean font for the entire Korean address
      if (koreanAvailable) {
        // The font is already registered, just set it
        var koreanFontName = KoreanFontHelper.getFontName();
        pdf.setFont(koreanFontName);
        pdf.setFontSize(fontSize);
        pdf.setTextColor(textColor);

        const koreanLines = pdf.splitTextToSize(parsedAddress.koreanPart, this.CompanyDisplayAddressMaxLength());
        for (const line of koreanLines) {
          pdf.text(line, leftMargin, posY);
          posY += bufferGap + 0.5;
        }
      } else {
        // Fallback
        pdf.setFont('helvetica');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(textColor);
        pdf.text('[Korean text - font not available]', leftMargin, posY);
        posY += bufferGap + 0.5;
      }
    }

    // 4. Phone and Website
    const contactText = `${translatedLangText.T}: ${customerInfo.companyPhone}` +
      this.addSpaces(3) +
      `${translatedLangText.W}: ${customerInfo.companyWebsite}`;
    this.addTextWithFont(pdf, contactText, posY, leftX, fontSize, 'helvetica');

    return posY;
  }

  static addSpaces(count: number): string {
    return ' '.repeat(count);
  }

  static addMonths(date: Date, months: number): Date {
    const result = new Date(date);
    const wholeMonths = Math.floor(months);
    const partialMonthDays = (months - wholeMonths) * 30; // Approximate a month as 30 days

    result.setMonth(result.getMonth() + wholeMonths);
    result.setDate(result.getDate() + partialMonthDays);

    return result;
  }

  static async ReportFooter_CompanyInfo_portrait_r1(pdf: jsPDF,
    pageWidth: number, topMargin: number,
    bottomMargin: number, leftMargin: number,
    rightMargin: number, translateService: TranslateService) {

    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;
    var fontSz = 9;
    var startY = topMargin;
    const langText = {
      GST_REG: 'COMMON-FORM.GST-REG',
      PHONE: 'COMMON-FORM.PHONE',

    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }
    var textColor = '#666666';
    var companyInfo = `${customerInfo.companyName}`;
    var companyAdd = `${customerInfo.companyAddress}`
    var PhoneGST = `${translatedLangText.PHONE}: ${customerInfo.companyPhone} | ${translatedLangText.GST_REG}: ${customerInfo.companyGST}`;

    const totalPages = pdf.getNumberOfPages();
    for (let page = 1; page <= totalPages; page++) {
      pdf.setPage(page);

      // Y position from bottom
      let posY = topMargin;

      // Add text lines
      this.addText(pdf, companyInfo, posY, leftMargin, fontSz, false, 'helvetica', true, 55, false, textColor);
      posY += (fontSz / 2);
      this.addText(pdf, companyAdd, posY, leftMargin, fontSz, false, 'helvetica', true, 55, false, textColor);
      // this.addText(pdf, phoneGST, posY, leftMargin, fontSz, false, 'helvetica', true, 55, false, textColor);
    }


    //  this.addText(pdf, companyInfo, posY, leftMargin, fontSz,false,'helvetica',true,55,false,textColor);
    //  posY+=(fontSz/2);
    //  this.addText(pdf, companyAdd, posY, leftMargin, fontSz,false,'helvetica',true,55,false,textColor);

  }

  static TableHeaderFontSize_Portrait(): number {
    return 8;
  }
  static ContentFontSize_Portrait(): number {
    return 8;
  }

  static TableHeaderFontSize_Landscape(): number {
    return 8;
  }
  static TableHeaderFontSizeXS_Landscape(): number {
    return 6.5;
  }

  static ContentFontSize_Landscape(): number {
    return 7;
  }

  static TableContentFontSizeXS_Landscape(): number {
    return 5.5;
  }
  static TitleFontSize(): number {
    return 14
  }

  static SubTitleFontSize_Portrait(): number {
    return 8
  }

  static SubTitleFontSize_Portrait_enlarge(): number {
    return 10;
  }


  static TitlePositionY_Landscape(): number {
    return this.TitlePositionY_Portrait();
  }

  static TitlePositionY_Portrait(): number {
    var bufferGap = 2;
    return (38 - bufferGap);
  }

  static SubTitlePositionY_Landscape(): number {
    return this.SubTitlePositionY_Portrait();
  }

  static SubTitlePositionY_Portrait(): number {
    var buffer = 6;
    return (this.TitlePositionY_Portrait() + buffer)
  }

  static SubTitleFontSize_Landscape(): number {
    return 8
  }

  static SubTitleFontSize_Landscape_enlarge(): number {
    return 10
  }


  static RightSubTitleFontSize(): number {
    const fontSize = 8;
    return fontSize;
  }

  static CenterSubTitleFontSize(): number {
    const fontSize = 11;
    return fontSize;
  }

  static FormatColon(first: any, second: any): string {
    return first + ": " + second;
  }

  static TableStartTopBuffer(): number {
    const gap = 2
    return gap;
  }

  static CompanyLogoTopBuffer(): number {
    const val = 3
    return val;
  }


  static CompanyAddressMaxLengthPerLine(): number {
    const val = 50;
    return val;
  }

  static CompanyDisplayAddressMaxLength(): number {
    const val = 105;
    return val;
  }

  static CompanyDisplayAddressMaxLength_portrait(): number {
    const val = 95;
    return val;
  }

  static async ReportFooter_CompanyInfo_portrait(pdf: jsPDF,
    pageWidth: number, topMargin: number,
    bottomMargin: number, leftMargin: number,
    rightMargin: number, translateService: TranslateService) {

    const translatedLangText: any = {};
    var posX = leftMargin;
    var posY = topMargin;
    var fontSz = 8;
    var startY = topMargin;
    const langText = {
      GST_REG: 'COMMON-FORM.GST-REG',
      PHONE: 'COMMON-FORM.PHONE',

    };
    // Translate each key in langText
    for (const key of Object.keys(langText) as (keyof typeof langText)[]) {
      try {
        translatedLangText[key] = await translateService.get(langText[key]).toPromise();
      } catch (error) {
        console.error(`Error translating key "${key}":`, error);
        translatedLangText[key] = langText[key]; // Fallback to the original key
      }
    }
    var minHeightHeaderCol = 4;
    var data: any[][] = [
      [
        { content: `${customerInfo.companyName}`, styles: { halign: 'left', valign: 'bottom', fontStyle: 'bold', fontSize: fontSz, minHeight: minHeightHeaderCol } },
        { content: `${customerInfo.companyAddress}`, rowSpan: 2, styles: { halign: 'left', valign: 'top', fontSize: fontSz + 1, minHeight: minHeightHeaderCol } },
        { content: `[Payment Conditions]`, rowSpan: 3, styles: { halign: 'center', valign: 'top', fontStyle: 'bold', fontSize: fontSz, minHeight: minHeightHeaderCol } },
      ],
      [
        { content: `${translatedLangText.GST_REG}: [GST Reg No]`, styles: { halign: 'left', valign: 'bottom', fontSize: fontSz, minHeight: minHeightHeaderCol } },
        '',
        ''
      ],
      [
        '',
        { content: `${translatedLangText.PHONE}: ${customerInfo.companyPhone}`, styles: { halign: 'left', valign: 'top', fontSize: fontSz, minHeight: minHeightHeaderCol } },
        ''
      ],

    ];

    var contentWidth = pageWidth - leftMargin - rightMargin;

    var tblCellWidth = (pageWidth - leftMargin - rightMargin) / 2;
    autoTable(pdf, {
      body: data,
      startY: startY, // Start table at the current startY value
      theme: 'grid',
      margin: { left: leftMargin },
      styles: {
        cellPadding: { left: 0.5, right: 0.5, top: 0, bottom: 0 },
        fontSize: fontSz,
        minCellHeight: minHeightHeaderCol,
        lineWidth: 0, // cell border thickness
        lineColor: [0, 0, 0], // black

      },
      tableWidth: contentWidth,
      columnStyles: {
        0: { cellWidth: tblCellWidth / 2 },
        1: { cellWidth: tblCellWidth / 2 },
        2: { cellWidth: tblCellWidth },

      },
      // headStyles: headStyles, // Custom header styles
      bodyStyles: {
        fillColor: [255, 255, 255],
        halign: 'left', // Left-align content for body by default
        valign: 'middle', // Vertically align content

      },
      pageBreak: 'avoid',
    });

  }

  static TankNo_ColWidth_Portrait() {
    return 28;
  }

  static TankNo_ColWidth_Landscape() {
    return 18;
  }

  static TankNo_ColWidth_Landscape_xs() {
    return 17;
  }

  static GapBetweenLeftTitleAndTable() {
    return 2;
  }

  static GapBetweenSubTitleAndTable_Portrait() {
    return 6;
    // return ((this.SubTitleFontSize_Portrait() / 2) + 1);
  }

  static GapBetweenSubTitleAndTable_Landscape() {
    return 6;
    // return ((this.SubTitleFontSize_Landscape() / 2) + 1);;
  }

  static drawBoxWithText(
    doc: jsPDF,
    options: BoxTextOptions
  ) {
    const {
      x,
      y,
      width,
      height,
      text,
      borderColor = [240, 240, 240],
      fillColor = [240, 240, 240],
      textColor = [0, 0, 0],
      font = 'helvetica',
      fontStyle = 'normal',
      fontSize = 13,
      paddingY = -6,
      paddingX = 7,
      radius = 1.5,
      lineWidth = 0
    } = options;

    // Border
    doc.setDrawColor(...borderColor);
    doc.setLineWidth(lineWidth);

    // Fill (optional)
    if (fillColor) {
      doc.setFillColor(...fillColor);
    }

    const drawMode = fillColor ? 'FD' : 'S';

    // Rectangle
    if (radius > 0) {
      doc.roundedRect(x, y, width, height, radius, radius, drawMode);
    } else {
      doc.rect(x, y, width, height, drawMode);
    }

    // Text
    doc.setTextColor(...textColor);
    doc.setFont(font, fontStyle);
    doc.setFontSize(fontSize);

    const lines = Array.isArray(text) ? text : [text];

    let textY = y + paddingY + fontSize;

    lines.forEach(line => {
      doc.text(line, x + paddingX, textY);
      textY += fontSize + 2;
    });
  }

  // static registerKoreanFont(
  //   doc: jsPDF,
  //   fontName: string = 'SourceHanSans-Normal'
  // ): jsPDF {
  //   try {
  //     // Check if font data is available globally
  //     const fontData = (window as any).FontSourceHanSansNormal;

  //     if (!fontData) {
  //       console.error('Font data not found. Make sure source-han-sans-normal.js is loaded.');
  //       return doc;
  //     }

  //     // Register the font file in VFS (Virtual File System)
  //     doc.addFileToVFS(`${fontName}.ttf`, fontData);

  //     // Add the font to jsPDF
  //     doc.addFont(`${fontName}.ttf`, fontName, 'normal');

  //     // Set the font as current
  //     doc.setFont(fontName);

  //     console.log('Korean font registered successfully');
  //     return doc;
  //   } catch (error) {
  //     console.error('Error registering Korean font:', error);
  //     return doc;
  //   }
  // }

  // // Helper function to check if text contains Korean characters
  // static containsKorean(text: string): boolean {
  //   // Korean Unicode range: AC00-D7AF (Hangul syllables)
  //   const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]/g;
  //   return koreanRegex.test(text);
  // }

  // // Function to split address into English and Korean parts
  // static splitAddressByLanguage(address: string): { english: string, korean: string } {
  //   // This regex matches Korean characters and common Korean punctuation
  //   const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF\s,.()\-]+/g;

  //   const koreanPart = address.match(koreanRegex)?.join('') || '';
  //   const englishPart = address.replace(koreanRegex, '').trim();

  //   return { english: englishPart, korean: koreanPart };
  // }
  // private static koreanFontRegistered = false;

  // static initializeKoreanFont(doc: jsPDF): boolean {
  //   try {
  //     const fontData = (window as any).FontSourceHanSansNormal;

  //     if (fontData && !this.koreanFontRegistered) {
  //       doc.addFileToVFS('SourceHanSans-Normal.ttf', fontData);
  //       doc.addFont('SourceHanSans-Normal.ttf', 'SourceHanSans-Normal', 'normal');
  //       this.koreanFontRegistered = true;
  //       console.log('✅ Korean font registered successfully');
  //       return true;
  //     }
  //     return this.koreanFontRegistered;
  //   } catch (error) {
  //     console.error('❌ Failed to register Korean font:', error);
  //     return false;
  //   }
  // }

  // // Helper to set font based on text content


  // static cleanAddress(address: string): string {
  //   // Remove any corrupted/weird characters
  //   // Keep only valid Unicode characters
  //   return address
  //     .replace(/[^\x20-\x7E\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF\s,.-]/g, '')
  //     .trim();
  // }

  // static splitAddressForDisplay(address: string): string[] {
  //   // Check if address contains Korean
  //   if (!this.containsKorean(address)) {
  //     // If no Korean, just wrap by length
  //     return this.wrapText(address, this.CompanyDisplayAddressMaxLength());
  //   }

  //   // Split by common separators and Korean/English segments
  //   const segments: string[] = [];
  //   const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]+/;

  //   // Try to split English and Korean parts
  //   const parts = address.split(',').map(p => p.trim());

  //   let currentLine = '';
  //   const maxLineLength = this.CompanyDisplayAddressMaxLength();

  //   for (const part of parts) {
  //     // If this part contains Korean and is long, keep it separate
  //     if (koreanRegex.test(part) && part.length > 10) {
  //       if (currentLine) {
  //         segments.push(currentLine);
  //         currentLine = '';
  //       }
  //       segments.push(part);
  //     } else {
  //       // Combine with previous parts
  //       const testLine = currentLine ? `${currentLine}, ${part}` : part;
  //       if (testLine.length <= maxLineLength) {
  //         currentLine = testLine;
  //       } else {
  //         if (currentLine) segments.push(currentLine);
  //         currentLine = part;
  //       }
  //     }
  //   }

  //   if (currentLine) {
  //     segments.push(currentLine);
  //   }

  //   // Ensure we don't have empty lines
  //   return segments.filter(s => s.length > 0);
  // }

  // static wrapText(text: string, maxWidth: number): string[] {
  //   const words = text.split(' ');
  //   const lines: string[] = [];
  //   let currentLine = '';

  //   for (const word of words) {
  //     const testLine = currentLine ? `${currentLine} ${word}` : word;
  //     if (testLine.length <= maxWidth) {
  //       currentLine = testLine;
  //     } else {
  //       if (currentLine) lines.push(currentLine);
  //       currentLine = word;
  //     }
  //   }

  //   if (currentLine) lines.push(currentLine);
  //   return lines;
  // }

  // Split address into language-specific segments
  static splitAddressByLanguage(address: string): Array<{ text: string, isKorean: boolean }> {
    const segments: Array<{ text: string, isKorean: boolean }> = [];
    let currentSegment = '';
    let currentIsKorean = false;

    for (const char of address) {
      const isKorean = KoreanFontHelper.hasKorean(char);

      // If language changes, save current segment
      if (currentSegment && isKorean !== currentIsKorean) {
        segments.push({ text: currentSegment.trim(), isKorean: currentIsKorean });
        currentSegment = '';
      }

      currentIsKorean = isKorean;
      currentSegment += char;
    }

    // Save last segment
    if (currentSegment) {
      segments.push({ text: currentSegment.trim(), isKorean: currentIsKorean });
    }

    return segments.filter(s => s.text.length > 0);
  }

  static setFontForText(pdf: jsPDF, text: string, baseFontSize: number = 9) {
    if (KoreanFontHelper.hasKorean(text)) {
      pdf.setFont('SourceHanSans-Normal');
    } else {
      pdf.setFont('helvetica');
    }
    pdf.setFontSize(baseFontSize);
  }

  // Render text with mixed languages properly
  static renderMixedText(pdf: jsPDF, text: string, y: number, x: number, fontSize: number) {
    const segments = this.splitAddressByLanguage(text);
    let currentX = x;

    for (const segment of segments) {
      // Set the correct font
      const fontName = segment.isKorean ? 'SourceHanSans-Normal' : 'helvetica';
      pdf.setFont(fontName);
      pdf.setFontSize(fontSize);

      // Calculate position for this segment
      const textWidth = pdf.getStringUnitWidth(segment.text) * fontSize / pdf.internal.scaleFactor;

      // Draw the text
      pdf.text(segment.text, currentX, y);

      // Move X position for next segment
      currentX += textWidth;
    }
  }

  static addTextWithFont(
    pdf: jsPDF,
    text: string,
    y: number,
    x: number,
    fontSize: number,
    fontName: string
  ) {
    pdf.setFont(fontName);
    pdf.setFontSize(fontSize);
    pdf.text(text, x, y);
  }

  static wrapAddressLines(address: string, maxWidth: number): string[] {
    const lines: string[] = [];
    let currentLine = '';
    const segments = this.splitAddressByLanguage(address);

    for (const segment of segments) {
      const testLine = currentLine ? `${currentLine} ${segment.text}` : segment.text;

      if (testLine.length > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = segment.text;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

}