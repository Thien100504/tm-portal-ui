import { describe, expect, it } from 'vitest';
import { findMatch, stripAccents } from './textMatch';

describe('stripAccents', () => {
  it('removes Vietnamese accents, đ included', () => {
    expect(stripAccents('Nguyễn Văn Đức')).toBe('Nguyen Van Duc');
    expect(stripAccents('plain')).toBe('plain');
  });
});

describe('findMatch', () => {
  const part = (text, query) => {
    const m = findMatch(text, query);
    return m && text.slice(m[0], m[1]);
  };

  it('ignores case', () => {
    expect(part('Trang chủ', 'TRANG')).toBe('Trang');
  });

  it('ignores accents when none are typed', () => {
    expect(part('Nguyễn Văn Đức', 'nguyen')).toBe('Nguyễn');
    expect(part('Nguyễn Văn Đức', 'van duc')).toBe('Văn Đức');
    expect(part('Quản lý đơn hàng', 'don hang')).toBe('đơn hàng');
  });

  it('keeps accents that are typed', () => {
    expect(findMatch('Thanh toán', 'thánh')).toBeNull();
    expect(part('Thanh toán', 'toán')).toBe('toán');
  });

  it('matches a query with some accents typed', () => {
    expect(part('Nguyễn Văn Đức', 'nguyễn van')).toBe('Nguyễn Văn');
    expect(findMatch('Nguyen Văn', 'nguyễn van')).toBeNull();
    // the second "thanh" is the one with the typed accent
    expect(part('Thanh và thánh', 'thánh')).toBe('thánh');
  });

  it('reads a decomposed query like the composed one', () => {
    expect(part('Nguyễn Văn', 'Nguyễn'.normalize('NFD'))).toBe('Nguyễn');
  });

  it('keeps the indexes right for decomposed text', () => {
    const nfd = 'Nguyễn'.normalize('NFD');
    expect(part(`Ông ${nfd}`, 'nguyen')).toBe(nfd);
  });

  it('is null without a match or a query', () => {
    expect(findMatch('Thanh toán', 'zzz')).toBeNull();
    expect(findMatch('Thanh toán', '')).toBeNull();
  });
});
